import type { ReactNode } from "react";

import { Accordion } from "@tenstorrent/vesper/accordion";
import { Code } from "@tenstorrent/vesper/code";

import { LINKS } from "../links";
import { Container, Section, SectionHeading } from "./Layout";

const c = (text: string) => <Code translate="no">{text}</Code>;

const FAQ: { q: string; a: ReactNode }[] = [
  {
    q: "Do I need to change my training code?",
    a: (
      <>
        No. {c("kiln record")} wraps the command you already run. If you want
        named regions in the timeline, such as data loading or the optimizer
        step, wrap them in {c('with kiln.region("optimizer"):')}. That part is
        optional.
      </>
    ),
  },
  {
    q: "How much does recording slow my run down?",
    a: (
      <>
        About 2% on Kiln’s benchmark suite. Kiln reads hardware counters that
        the chips already keep, and doesn’t instrument your Python. For long
        runs, {c("--sample 1/10")} records every tenth step.
      </>
    ),
  },
  {
    q: "How are the suggestions made, and can I trust them?",
    a: (
      <>
        Each insight comes from a documented rule that checks measured counters,
        such as a kernel’s DRAM bandwidth or the time chips spend waiting on a
        collective. Kiln shows the numbers behind every suggestion, and its time
        estimates assume nothing else changes. Measure the result with{" "}
        {c("kiln diff")}.
      </>
    ),
  },
  {
    q: "Does my trace leave my machine?",
    a: (
      <>
        No. A trace is a single {c(".kiln")} file, and {c("kiln view")} serves
        it from localhost. Kiln has no account and no telemetry. To share a
        trace, send the file.
      </>
    ),
  },
  {
    q: "How big are trace files?",
    a: (
      <>
        Around 2&nbsp;MB per chip per recorded step. Use {c("--steps")} to
        record fewer steps, or {c("--ops-only")} to drop kernel-level detail.
      </>
    ),
  },
  {
    q: "Is Kiln free?",
    a: "Yes. Kiln is Apache-2.0 licensed and developed in the open on GitHub. Issues and pull requests are welcome.",
  },
];

export function Faq() {
  return (
    <Section labelledBy="faq">
      <Container className="grid gap-vesper-10 lg:grid-cols-12 lg:gap-vesper-16">
        <div className="lg:sticky lg:top-vesper-24 lg:col-span-4 lg:self-start">
          <SectionHeading id="faq" title="Frequently asked questions">
            More in the{" "}
            <a
              href={LINKS.docs}
              className="rounded-vesper-half text-vesper-text-link-default underline decoration-vesper-border-primary underline-offset-4 transition-colors duration-150 hover:text-vesper-text-link-hover focus-visible:outline-2 focus-visible:outline-vesper-border-focus"
            >
              docs
            </a>
            , or ask on{" "}
            <a
              href={LINKS.discord}
              className="rounded-vesper-half text-vesper-text-link-default underline decoration-vesper-border-primary underline-offset-4 transition-colors duration-150 hover:text-vesper-text-link-hover focus-visible:outline-2 focus-visible:outline-vesper-border-focus"
            >
              Discord
            </a>
            .
          </SectionHeading>
        </div>
        <div className="flex flex-col gap-vesper-2 lg:col-span-8">
          {FAQ.map((item, index) => (
            <Accordion
              key={item.q}
              title={
                // the trigger is a centered <button> set in label-md-bold
                // (100% leading), so wrapped titles need text-left and leading
                <span className="text-left leading-vesper-snug">{item.q}</span>
              }
              defaultOpen={index === 0}
            >
              <span className="text-vesper-text-secondary">{item.a}</span>
            </Accordion>
          ))}
        </div>
      </Container>
    </Section>
  );
}
