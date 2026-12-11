import { Badge } from "@tenstorrent/vesper/badge";
import { Code } from "@tenstorrent/vesper/code";
import { ArrowRight } from "@tenstorrent/vesper/icons";
import { Snippet } from "@tenstorrent/vesper/snippet";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { Typography } from "@tenstorrent/vesper/typography";

import { INSTALL, LINKS } from "../links";
import { TraceViewer } from "../trace/TraceViewer";
import { Container } from "./Layout";

export function Hero() {
  return (
    <section id="top" aria-labelledby="hero-title" className="relative">
      {/* dot grid that fades out behind the headline */}
      <div
        aria-hidden="true"
        className="bg-vesper-dot-pattern-primary pointer-events-none absolute inset-x-0 top-0 h-[36rem] [mask-image:linear-gradient(to_bottom,black,transparent)]"
      />

      <Container className="relative pt-vesper-16 sm:pt-vesper-24">
        <a
          href="#ci"
          className="group mb-vesper-8 inline-flex max-w-full items-center gap-vesper-2 rounded-full border border-vesper-border-tertiary bg-vesper-background-primary py-vesper-1 pr-vesper-3 pl-vesper-1 transition-colors duration-150 hover:border-vesper-border-primary focus-visible:outline-2 focus-visible:outline-vesper-border-focus"
        >
          <Badge
            size="sm"
            variant="accent"
            className="shrink-0 whitespace-nowrap"
          >
            New in 0.9
          </Badge>
          <Typography as="span" variant="copy-sm" className="truncate">
            <Code translate="no">kiln diff</Code>{" "}
            <span className="hidden sm:inline">
              fails CI on performance regressions
            </span>
            <span className="sm:hidden">in CI</span>
          </Typography>
          <ArrowRight
            aria-hidden="true"
            className="size-vesper-3 shrink-0 transition-transform duration-150 group-hover:translate-x-vesper-half"
          />
        </a>

        <Typography
          as="h1"
          id="hero-title"
          variant="display-lg"
          className="type-fluid-display max-w-4xl"
        >
          See where every millisecond of your model goes.
        </Typography>

        <Typography
          variant="copy-xl"
          className="mt-vesper-6 max-w-2xl text-vesper-text-secondary"
        >
          Kiln is an open-source profiler for ML workloads on AI accelerators.
          It records a trace of your run, breaks the time down op by op and
          kernel by kernel across every chip, and tells you what to fix.
        </Typography>

        <div className="mt-vesper-10 flex flex-col items-start gap-vesper-5 sm:flex-row sm:items-center sm:gap-vesper-8">
          <Snippet
            variant="contrast"
            className="w-full gap-vesper-4 sm:w-auto"
            aria-label="Install command"
            translate="no"
          >
            {INSTALL}
          </Snippet>
          <TextButton
            as="a"
            href={LINKS.quickstart}
            className="tap-area"
            iconRight={<ArrowRight aria-hidden="true" />}
          >
            Read the quickstart
          </TextButton>
        </div>
      </Container>

      <Container className="relative pt-vesper-16">
        <div id="product">
          <TraceViewer />
        </div>
      </Container>
    </section>
  );
}
