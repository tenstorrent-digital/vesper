import { type KeyboardEvent, type ReactNode, useId, useState } from "react";

import { Code } from "@tenstorrent/vesper/code";
import { Material } from "@tenstorrent/vesper/material";
import { Typography } from "@tenstorrent/vesper/typography";

import {
  CHIPS,
  formatMs,
  formatS,
  INSIGHTS,
  LAYERS_SHOWN,
  MODEL_LAYERS,
  STEP_MS,
  summariseOps,
} from "../trace/data";
import { CodeBlock } from "./CodeBlock";
import { Container, Section, SectionHeading } from "./Layout";

const ESC = "\u001b[";
const dim = (s: string) => `${ESC}2m${s}${ESC}0m`;
const green = (s: string) => `${ESC}32m${s}${ESC}0m`;
const yellow = (s: string) => `${ESC}33m${s}${ESC}0m`;
const red = (s: string) => `${ESC}31m${s}${ESC}0m`;
const cyan = (s: string) => `${ESC}36m${s}${ESC}0m`;
// no ANSI bold (SGR 1): CodeBlock renders it at weight 700, which Vesper's
// type scale doesn't use. Undimmed text gives the emphasis instead.
const prompt = (cmd: string) => `${dim("$")} ${cmd}`;

const PER_STEP = MODEL_LAYERS / LAYERS_SHOWN / CHIPS;
const SUMMARY = summariseOps();

const topOps = SUMMARY.slice(0, 6)
  .map(
    (op) =>
      `  ${op.name.padEnd(16)}${formatMs(op.total * PER_STEP).padStart(10)}${`${op.share.toFixed(1)}%`.padStart(9)}`,
  )
  .join("\n");

const flagged = INSIGHTS.filter((i) => i.severity !== "ok");
const saved = flagged.reduce((sum, i) => sum + i.savesMs, 0);

type StepId = "record" | "view" | "fix";

const STEPS: {
  id: StepId;
  command: string;
  title: string;
  body: ReactNode;
  output: string;
}[] = [
  {
    id: "record",
    command: "kiln record python train.py",
    title: "Record",
    body: (
      <>
        Put <Code translate="no">kiln record</Code> in front of the command you
        already run. Kiln skips warm-up steps, reads counters from every chip,
        and writes one trace file.
      </>
    ),
    output: [
      prompt("kiln record python train.py --steps 20"),
      `${cyan("kiln 0.9.2")} ${dim("·")} found 4 chips (2× Wormhole n300) ${dim("·")} PyTorch 2.5 + TT-NN`,
      `${dim("warming up")} steps 0–4, recording steps 5–20`,
      `  ${green("████████████████████")} 20/20 steps ${dim("· 24.8 s")}`,
      "",
      ...[10.1, 10.2, 10.4, 10.1].map(
        (mb, chip) =>
          `  ${dim(`chip ${chip}`)}   312 ops/step   ${mb.toFixed(1)} MB`,
      ),
      "",
      `${green("✓")} trace saved to runs/llama-8b/step-412.kiln ${dim("(41 MB)")}`,
      `  step time ${formatS(STEP_MS)} ${dim("± 0.01")}  ·  overhead ${green("1.9%")}`,
    ].join("\n"),
  },
  {
    id: "view",
    command: "kiln view",
    title: "View",
    body: (
      <>
        <Code translate="no">kiln view</Code> opens the latest trace in a local
        web viewer, with every chip on one timeline and every op broken down
        into the kernels it launched. A summary prints in your terminal too.
      </>
    ),
    output: [
      prompt("kiln view"),
      `opening runs/llama-8b/step-412.kiln`,
      `${green("→")} ${cyan("http://localhost:7070")}`,
      "",
      dim(
        `  ${"op".padEnd(16)}${"per step".padStart(10)}${"share".padStart(9)}`,
      ),
      topOps,
      dim(`  … ${SUMMARY.length - 6} more ops`),
      "",
      dim("press o to open the browser, q to quit"),
    ].join("\n"),
  },
  {
    id: "fix",
    command: "kiln insights",
    title: "Fix",
    body: (
      <>
        Kiln ranks what it found by the time you’d get back, explains why each
        op is slow, and shows the change to make. Fix one, record again, and
        compare the runs with <Code translate="no">kiln diff</Code>.
      </>
    ),
    output: [
      prompt("kiln insights"),
      `${flagged.length} suggestions ${dim("·")} up to ${green(`${saved} ms per step`)} ${dim(`(${((saved / STEP_MS) * 100).toFixed(0)}%)`)}`,
      "",
      ...flagged.flatMap((insight) => [
        `${insight.severity === "high" ? red(" HIGH ") : yellow(" MED  ")} ${insight.title.padEnd(36)} ${green(`−${insight.savesMs} ms`)}`,
        dim(`       ${insight.ops.join(", ")} · kiln explain ${insight.id}`),
      ]),
      "",
      `${green("✓")} down_proj is compute-bound at 91%, nothing to change`,
      dim("run kiln explain <id> for the numbers behind each one"),
    ].join("\n"),
  },
];

const tabId = (id: StepId) => `how-step-${id}`;

export function HowItWorks() {
  const [active, setActive] = useState<StepId>("record");
  const step = STEPS.find((s) => s.id === active) ?? STEPS[0];
  const panelId = useId();

  // a vertical tablist: up and down move between steps
  const move = (event: KeyboardEvent<HTMLOListElement>) => {
    const index = STEPS.findIndex((s) => s.id === active);
    const delta =
      event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const next = STEPS[(index + delta + STEPS.length) % STEPS.length];
    setActive(next.id);
    document.getElementById(tabId(next.id))?.focus();
  };

  return (
    <Section labelledBy="how-it-works">
      <Container>
        <SectionHeading
          id="how-it-works"
          title="Wrap the command you already run"
        >
          There’s no SDK to import and no decorators to add. Kiln reads counters
          the chips already keep.
        </SectionHeading>

        <div className="mt-vesper-12 grid items-start gap-vesper-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <ol
            role="tablist"
            aria-orientation="vertical"
            aria-label="Steps"
            className="flex flex-col gap-vesper-3"
            onKeyDown={move}
          >
            {STEPS.map((s, index) => {
              const isActive = s.id === active;
              return (
                <li key={s.id} role="presentation">
                  <Material
                    as="button"
                    type="button"
                    role="tab"
                    id={tabId(s.id)}
                    aria-selected={isActive}
                    aria-controls={panelId}
                    tabIndex={isActive ? 0 : -1}
                    variant="interactive"
                    state={isActive ? "selected" : undefined}
                    onClick={() => setActive(s.id)}
                    className="flex w-full gap-vesper-4 p-vesper-5 text-left"
                  >
                    <Typography
                      as="span"
                      variant="label-md-mono"
                      className="pt-vesper-half text-vesper-text-tertiary"
                    >
                      {index + 1}
                    </Typography>
                    <span className="flex min-w-0 flex-col gap-vesper-2">
                      <span className="flex flex-wrap items-baseline gap-x-vesper-3 gap-y-vesper-1">
                        <Typography as="span" variant="heading-xs">
                          {s.title}
                        </Typography>
                        <Typography
                          as="span"
                          variant="copy-sm-mono"
                          className="text-vesper-text-secondary"
                          translate="no"
                        >
                          {s.command}
                        </Typography>
                      </span>
                      {isActive && (
                        <Typography
                          as="span"
                          variant="copy-sm"
                          className="text-vesper-text-secondary"
                        >
                          {s.body}
                        </Typography>
                      )}
                    </span>
                  </Material>
                </li>
              );
            })}
          </ol>

          <div
            id={panelId}
            role="tabpanel"
            aria-labelledby={tabId(active)}
            className="min-w-0"
          >
            <CodeBlock
              key={step.id}
              lang="ansi"
              aria-label={`Terminal output of ${step.command}`}
            >
              {/* terminals print plain spaces, and copied commands need them too */}
              {step.output.replaceAll("\u00A0", " ")}
            </CodeBlock>
          </div>
        </div>
      </Container>
    </Section>
  );
}
