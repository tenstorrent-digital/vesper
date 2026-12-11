import type { ReactNode } from "react";

import { Badge } from "@tenstorrent/vesper/badge";
import { Code } from "@tenstorrent/vesper/code";
import { Material } from "@tenstorrent/vesper/material";
import { Typography } from "@tenstorrent/vesper/typography";

import {
  CHIPS,
  findOp,
  formatMs,
  formatPct,
  formatS,
  LAYERS_SHOWN,
  MODEL_LAYERS,
  STEP_MS,
  summariseOps,
  TRACE,
} from "../trace/data";
import { KernelList, MeterBar, TraceSlice } from "../trace/parts";
import { Container, Section, SectionHeading } from "./Layout";

/* fragments of Kiln's UI, built from the same trace */

// the first all_reduce of the window, one op per chip
const FIRST_REDUCE = TRACE.ops
  .filter((op) => op.name === "all_reduce")
  .slice(0, CHIPS);
const LAST_ARRIVAL = Math.max(...FIRST_REDUCE.map((op) => op.start));
const SLOW_CHIP = FIRST_REDUCE.find((op) => op.start === LAST_ARRIVAL)!.chip;

function FragmentFrame({
  title,
  children,
}: {
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <Material
      variant="raised"
      className="flex min-w-0 flex-col gap-vesper-5 p-vesper-5 sm:p-vesper-6"
    >
      <Typography
        as="p"
        variant="copy-xs-mono"
        className="text-vesper-text-tertiary"
        translate="no"
      >
        {title}
      </Typography>
      {children}
    </Material>
  );
}

function ChipWaitFragment() {
  return (
    <FragmentFrame title="timeline · layer 14 · 13–22 ms">
      <TraceSlice
        from={13}
        to={22}
        highlight="all_reduce"
        marker={{ at: LAST_ARRIVAL, label: `chip ${SLOW_CHIP} arrives` }}
      />
    </FragmentFrame>
  );
}

function KernelFragment() {
  const op = findOp("attention", 0);
  return (
    <FragmentFrame title={`attention · chip 0 · ${formatMs(op.duration)}`}>
      <KernelList op={op} />
    </FragmentFrame>
  );
}

const PER_STEP = MODEL_LAYERS / LAYERS_SHOWN / CHIPS;
const SAVED = 98;
const DIFF_ROWS = summariseOps()
  .slice(0, 4)
  .map((op) => {
    const before = op.total * PER_STEP;
    return {
      name: op.name,
      before,
      after: op.name === "attention" ? before - SAVED : before,
    };
  });
const DIFF_MAX = DIFF_ROWS[0].before;

function DiffFragment() {
  const after = STEP_MS - SAVED;
  return (
    <FragmentFrame title="kiln diff main.kiln fused-attn.kiln · per step">
      <div className="flex flex-wrap items-center gap-x-vesper-3 gap-y-vesper-2">
        <Typography as="span" variant="label-md">
          Step time
        </Typography>
        <Typography as="span" variant="label-md-mono">
          {formatS(STEP_MS)} → {formatS(after)}
        </Typography>
        <Badge size="sm" variant="success" subtle>
          {formatPct(((after - STEP_MS) / STEP_MS) * 100).replace("-", "−")}
        </Badge>
        <ul
          aria-label="Legend"
          className="ml-auto flex gap-vesper-4 text-vesper-text-tertiary"
        >
          <li className="flex items-center gap-vesper-2">
            <span className="h-vesper-1 w-vesper-4 rounded-full bg-vesper-border-primary" />
            <Typography as="span" variant="label-xs">
              main
            </Typography>
          </li>
          <li className="flex items-center gap-vesper-2">
            <span className="h-vesper-1 w-vesper-4 rounded-full bg-vesper-icon-accent" />
            <Typography as="span" variant="label-xs">
              fused-attn
            </Typography>
          </li>
        </ul>
      </div>
      <ul className="flex flex-col gap-vesper-4">
        {DIFF_ROWS.map((row) => {
          const delta = row.after - row.before;
          return (
            <li
              key={row.name}
              className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_minmax(0,4.5rem)] items-center gap-x-vesper-3"
            >
              <Typography
                as="span"
                variant="label-sm-mono"
                className="truncate"
                translate="no"
              >
                {row.name}
              </Typography>
              <div className="flex flex-col gap-vesper-1">
                <MeterBar
                  value={(row.before / DIFF_MAX) * 100}
                  fill="var(--vesper-color-border-primary)"
                />
                <MeterBar
                  value={(row.after / DIFF_MAX) * 100}
                  fill="var(--vesper-color-icon-accent)"
                />
              </div>
              <Typography
                as="span"
                variant="label-xs-mono"
                className={`text-right ${
                  Math.abs(delta) < 1
                    ? "text-vesper-text-tertiary"
                    : "text-vesper-text-success"
                }`}
              >
                {Math.abs(delta) < 1 ? "±0" : `−${Math.round(-delta)}`}&nbsp;ms
              </Typography>
            </li>
          );
        })}
      </ul>
    </FragmentFrame>
  );
}

/* the section */

const ROWS: {
  question: string;
  answer: ReactNode;
  fragment: ReactNode;
}[] = [
  {
    question: "Which chip is holding things up?",
    answer: (
      <>
        All chips share one timeline, with collectives lined up. A collective
        finishes when the slowest chip arrives, so the time the others spend
        waiting is hatched. A straggler shows up as the one lane without
        hatching.
      </>
    ),
    fragment: <ChipWaitFragment />,
  },
  {
    question: "Why is it slow?",
    answer: (
      <>
        Every op expands into the kernels it launched. Kiln labels each kernel
        compute-bound, memory-bound or waiting, and shows how close it gets to
        the chip’s limit. Here, softmax uses 41% of DRAM bandwidth and does
        almost no math.
      </>
    ),
    fragment: <KernelFragment />,
  },
  {
    question: "Did my change help?",
    answer: (
      <>
        <Code translate="no">kiln diff</Code> compares two traces op by op.
        After switching to fused attention, the step got {SAVED}&nbsp;ms faster,
        and every other op stayed where it was.
      </>
    ),
    fragment: <DiffFragment />,
  },
];

const MORE = [
  {
    question: "Which op is slow?",
    answer:
      "Time is grouped by op, summed over every recorded step and chip, and sorted. The op that matters most is at the top.",
  },
  {
    question: "What should I change?",
    answer:
      "Insights are ranked by the time you’d get back. Each one names the ops, explains the cause and shows the code change.",
  },
  {
    question: "Where does my trace go?",
    answer:
      "Nowhere. A trace is a file on your disk, the viewer runs on localhost, and Kiln sends no telemetry.",
  },
];

export function Features() {
  return (
    <Section labelledBy="features">
      <Container>
        <SectionHeading
          id="features"
          title="What you can see in a Kiln trace"
        />

        <div className="mt-vesper-12 flex flex-col gap-vesper-16 lg:gap-vesper-20">
          {ROWS.map((row, index) => (
            <div
              key={row.question}
              className="grid items-center gap-vesper-8 lg:grid-cols-2 lg:gap-vesper-16"
            >
              <div className="flex max-w-lg flex-col gap-vesper-4">
                <Typography as="h3" variant="heading-md">
                  {row.question}
                </Typography>
                <Typography
                  variant="copy-md"
                  className="text-vesper-text-secondary"
                >
                  {row.answer}
                </Typography>
              </div>
              <div className={index % 2 === 1 ? "lg:order-first" : ""}>
                {row.fragment}
              </div>
            </div>
          ))}
        </div>

        <ul className="mt-vesper-16 grid gap-x-vesper-10 gap-y-vesper-8 border-t border-vesper-border-tertiary pt-vesper-10 md:grid-cols-3">
          {MORE.map((item) => (
            <li key={item.question} className="flex flex-col gap-vesper-2">
              <Typography as="h3" variant="heading-xs">
                {item.question}
              </Typography>
              <Typography
                variant="copy-sm"
                className="text-vesper-text-secondary"
              >
                {item.answer}
              </Typography>
            </li>
          ))}
        </ul>
      </Container>
    </Section>
  );
}
