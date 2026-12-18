import { useState } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Material } from "@tenstorrent/vesper/material";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Typography } from "@tenstorrent/vesper/typography";

import { FrontierChart } from "../components/FrontierChart";
import {
  clearFilters,
  FilterBar,
  useModelFilters,
} from "../components/ModelFilters";
import { ModelMark } from "../components/ModelMark";
import { taskName, useTask } from "../components/TaskPicker";
import { MODELS } from "../data/models";
import {
  dominator,
  frontierOf,
  ranked,
  withinNoise,
  type Axis,
  type Row,
} from "../data/score";
import {
  atPrice,
  fmt1,
  fmtInt,
  fmtUsd,
  gap1,
  NBSP,
  priceRatio,
} from "../lib/format";
import { Link, setParams, useLocation } from "../lib/router";

export function Tradeoff() {
  const task = useTask();
  const { params } = useLocation();
  const axis: Axis = params.get("axis") === "speed" ? "speed" : "price";
  const [hover, setHover] = useState<string | null>(null);

  const { matches, constraints } = useModelFilters();
  const list = ranked(task).filter((r) => matches(r.model));
  const ids = list.map((r) => r.model.id);
  const front = frontierOf(list, axis);
  const below = list.length - front.length;
  const noisyCount = list.filter((r) => {
    const d = dominator(r, list, axis);
    return d && !front.includes(r) && withinNoise(r, d);
  }).length;
  const beaten = (id: string) => {
    const row = list.find((r) => r.model.id === id);
    return row ? (dominator(row, list, axis)?.model.id ?? null) : null;
  };
  const taskLabel = [
    task === "all" ? "all tasks" : taskName(task).toLowerCase(),
    ...constraints,
  ].join(", ");
  const missing = MODELS.length - ranked(task).length;

  return (
    <div className="flex flex-col gap-vesper-8">
      <header className="flex flex-col gap-vesper-2">
        <Typography as="h1" variant="heading-lg">
          Trade-off
        </Typography>
        <Typography
          variant="copy-sm"
          className="text-vesper-text-secondary tabular-nums"
        >
          {front.length} of {list.length} models on the frontier for {taskLabel}
          {missing > 0 && ` · ${missing} not measured (context under 32k)`}
        </Typography>
      </header>

      <FilterBar task={task} search={false} />

      {list.length < 2 ? (
        <section className="flex flex-col items-start gap-vesper-3 border-t border-vesper-border-tertiary py-vesper-12">
          <Typography as="h2" variant="heading-sm">
            {list.length
              ? "Only one model matches these filters"
              : "No models match these filters"}
          </Typography>
          <Typography variant="copy-sm" className="text-vesper-text-secondary">
            A frontier needs at least two models. Widen the size or license
            filters.
          </Typography>
          <Button variant="tertiary" size="sm" onClick={clearFilters}>
            Clear filters
          </Button>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-vesper-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <Material
            variant="outlined"
            className="flex min-w-0 flex-col gap-vesper-4 p-vesper-4 sm:p-vesper-6"
          >
            <div className="flex flex-col gap-vesper-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex flex-col gap-vesper-1">
                <Typography as="h2" variant="label-md-bold">
                  Score for {taskLabel} vs{" "}
                  {axis === "price" ? "price" : "decode speed"}
                </Typography>
                <Typography
                  variant="copy-sm"
                  className="text-vesper-text-secondary tabular-nums"
                >
                  {below} models sit below the line: another model scores at
                  least as high and{" "}
                  {axis === "price" ? "costs less" : "runs faster"}.
                  {noisyCount > 0 &&
                    ` For ${noisyCount} of them the gap is inside the 95% interval.`}
                </Typography>
              </div>
              {(["sm", "md"] as const).map((size) => (
                <Toggle
                  key={size}
                  size={size}
                  aria-label="Compare score against"
                  className={`shrink-0 self-start ${size === "sm" ? "hidden sm:inline-flex" : "sm:hidden"}`}
                  options={[
                    { value: "price", text: "Price" },
                    { value: "speed", text: "Speed" },
                  ]}
                  value={axis}
                  onValueChange={(v) =>
                    v && setParams({ axis: v === "price" ? null : v })
                  }
                />
              ))}
            </div>
            <div className="hidden sm:block">
              <FrontierChart
                task={task}
                axis={axis}
                kind="full"
                height={500}
                ids={ids}
                label={`Score for ${taskLabel} versus ${axis}. The stepped line joins the models nothing beats on both.`}
                onHover={setHover}
              />
            </div>
            <div className="sm:hidden">
              <FrontierChart
                task={task}
                axis={axis}
                kind="full"
                height={340}
                ids={ids}
                label={`Score for ${taskLabel} versus ${axis}. The stepped line joins the models nothing beats on both.`}
                onHover={setHover}
              />
            </div>
            <Legend band={axis === "price"} />
          </Material>

          <section
            aria-labelledby="frontier-heading"
            className="flex flex-col gap-vesper-4"
          >
            <Typography as="h2" id="frontier-heading" variant="heading-sm">
              On the frontier
            </Typography>
            <ol className="m-0 flex list-none flex-col p-0">
              {front.map((row, i) => {
                const prev = front[i - 1];
                return (
                  <li key={row.model.id} className="flex flex-col">
                    {prev && <Step from={prev} to={row} axis={axis} />}
                    <Link
                      href={`/models/${row.model.id}`}
                      className={`row-hover focus-ring -mx-vesper-2 flex items-center gap-vesper-3 rounded-vesper-2 px-vesper-2 py-vesper-2 text-vesper-text-primary no-underline ${hover === row.model.id || (hover && beaten(hover) === row.model.id) ? "bg-vesper-state-neutral-hover" : ""}`}
                    >
                      <ModelMark model={row.model} size={20} />
                      <Typography
                        as="span"
                        variant="label-md"
                        className="min-w-0 flex-1 truncate"
                      >
                        {row.model.name}
                      </Typography>
                      <span className="flex flex-col items-end gap-vesper-1">
                        <Typography
                          as="span"
                          variant="label-md-bold"
                          className="tabular-nums"
                        >
                          {fmt1(row.score)}
                        </Typography>
                        <Typography
                          as="span"
                          variant="label-xs"
                          className="text-vesper-text-tertiary tabular-nums"
                        >
                          {axis === "price"
                            ? `${fmtUsd(row.price)} / 1M`
                            : `${fmtInt(row.tps)} tok/s`}
                        </Typography>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
          </section>
        </div>
      )}
    </div>
  );
}

function Step({ from, to, axis }: { from: Row; to: Row; axis: Axis }) {
  const gain = gap1(to.score as number, from.score as number);
  const noisy = withinNoise(from, to);
  const cost =
    axis === "price"
      ? atPrice(priceRatio(to.price, from.price))
      : `${fmtInt(from.tps - to.tps)}${NBSP}tok/s slower`;
  return (
    <div className="flex items-center gap-vesper-3 py-vesper-1 pl-vesper-2">
      <span
        className="h-vesper-6 w-px bg-vesper-border-secondary"
        aria-hidden="true"
      />
      <Typography
        as="span"
        variant="label-xs"
        className={`tabular-nums ${noisy ? "text-vesper-text-tertiary" : "text-vesper-text-secondary"}`}
      >
        +{fmt1(gain)} {axis === "price" ? cost : `for ${cost}`}
        {noisy && " (within noise)"}
      </Typography>
    </div>
  );
}

const dot = (filled: boolean) => (
  <svg width="10" height="10" aria-hidden="true">
    <circle
      cx="5"
      cy="5"
      r="4"
      style={{
        fill: filled
          ? "var(--vesper-color-icon-accent)"
          : "var(--vesper-color-background-primary)",
        stroke: filled ? "none" : "var(--vesper-color-icon-tertiary)",
        strokeWidth: 1.25,
      }}
    />
  </svg>
);

function Legend({ band }: { band: boolean }) {
  return (
    <div className="flex flex-wrap gap-x-vesper-6 gap-y-vesper-2">
      <span className="inline-flex items-center gap-vesper-2">
        {dot(true)}
        <Typography
          as="span"
          variant="label-xs"
          className="text-vesper-text-secondary"
        >
          On the frontier
        </Typography>
      </span>
      <span className="inline-flex items-center gap-vesper-2">
        <svg width="10" height="10" aria-hidden="true">
          <circle
            cx="5"
            cy="5"
            r="4"
            style={{
              fill: "color-mix(in srgb, var(--vesper-color-icon-accent) 28%, var(--vesper-color-background-primary))",
              stroke: "var(--vesper-color-icon-accent)",
              strokeWidth: 1.5,
            }}
          />
        </svg>
        <Typography
          as="span"
          variant="label-xs"
          className="text-vesper-text-secondary"
        >
          Beaten, but within noise
        </Typography>
      </span>
      <span className="inline-flex items-center gap-vesper-2">
        {dot(false)}
        <Typography
          as="span"
          variant="label-xs"
          className="text-vesper-text-secondary"
        >
          Beaten on both axes
        </Typography>
      </span>
      <span className="inline-flex items-center gap-vesper-2">
        <svg width="6" height="14" aria-hidden="true">
          <line
            x1="3"
            x2="3"
            y1="1"
            y2="13"
            style={{ stroke: "var(--vesper-color-border-secondary)" }}
          />
        </svg>
        <Typography
          as="span"
          variant="label-xs"
          className="text-vesper-text-secondary"
        >
          95% interval
        </Typography>
      </span>
      {band && (
        <span className="inline-flex items-center gap-vesper-2">
          <svg width="14" height="14" aria-hidden="true">
            <rect
              x="0"
              y="3"
              width="14"
              height="8"
              style={{ fill: "var(--vesper-color-icon-accent)", opacity: 0.12 }}
            />
            <circle
              cx="7"
              cy="7"
              r="2.5"
              style={{ fill: "var(--vesper-color-icon-accent)" }}
            />
            <circle
              cx="7"
              cy="7"
              r="6"
              style={{
                fill: "none",
                stroke: "var(--vesper-color-icon-accent)",
                strokeWidth: 1.5,
              }}
            />
          </svg>
          <Typography
            as="span"
            variant="label-xs"
            className="whitespace-nowrap text-vesper-text-secondary"
          >
            Within 5 points of the leader, cheapest ringed
          </Typography>
        </span>
      )}
    </div>
  );
}
