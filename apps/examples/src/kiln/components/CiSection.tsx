import { Checkmark } from "@tenstorrent/vesper/icons";
import {
  TabPanel,
  TabsList,
  TabsRoot,
  TabTrigger,
} from "@tenstorrent/vesper/tabs";
import { Typography } from "@tenstorrent/vesper/typography";

import { CodeBlock } from "./CodeBlock";
import { Container, Section, SectionHeading } from "./Layout";

const WORKFLOW = `name: perf
on: pull_request

jobs:
  profile:
    runs-on: [self-hosted, wormhole-n300]
    steps:
      - uses: actions/checkout@v4
      - run: pip install kiln-profiler
      - run: kiln record -o pr.kiln python train.py --steps 20
      - run: kiln diff baseline/main.kiln pr.kiln --fail-above 3%`;

const E = "\u001b[";
const DIFF_OUTPUT = [
  `${E}2m$${E}0m kiln diff baseline/main.kiln pr.kiln --fail-above 3%`,
  `step time  1.21 s → 1.26 s  ${E}31m+3.9%${E}0m`,
  "",
  `${E}2m  op                main        pr         Δ${E}0m`,
  `  attention       273 ms    311 ms   ${E}31m+13.9%${E}0m`,
  `  gate_up_proj    238 ms    238 ms    ${E}2m+0.0%${E}0m`,
  `  qkv_proj        167 ms    166 ms    ${E}32m−0.6%${E}0m`,
  `  down_proj       125 ms    125 ms    ${E}2m+0.0%${E}0m`,
  "",
  `${E}33mattention${E}0m: softmax_bf16 +38 ms per step`,
  `${E}2m  sequence length 2048 → 4096 made the score matrix 4× larger${E}0m`,
  "",
  `${E}31m✗ step time regressed 3.9% (limit 3%)${E}0m`,
].join("\n");

const POINTS = [
  "Compares two traces op by op and kernel by kernel",
  "Names the kernel behind a regression, and the likely cause",
  "Exits non-zero past your threshold, so any CI system can gate on it",
];

export function CiSection() {
  return (
    <Section labelledBy="ci" className="bg-vesper-background-secondary">
      <Container className="grid items-start gap-vesper-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-vesper-16">
        <div className="flex flex-col gap-vesper-8">
          <SectionHeading id="ci" title="Catch slowdowns in code review">
            Record a trace in CI and diff it against main. A pull request that
            makes training slower fails, and the log names the op that got
            slower.
          </SectionHeading>
          <ul className="flex flex-col gap-vesper-3">
            {POINTS.map((point) => (
              <li key={point} className="flex gap-vesper-3">
                <Checkmark
                  aria-hidden="true"
                  className="mt-vesper-1 size-vesper-4 shrink-0 text-vesper-icon-success"
                />
                <Typography
                  variant="copy-md"
                  className="text-vesper-text-secondary"
                >
                  {point}
                </Typography>
              </li>
            ))}
          </ul>
        </div>

        <TabsRoot variant="secondary" defaultValue="output" className="min-w-0">
          <TabsList aria-label="CI example">
            <TabTrigger value="output">Pull request log</TabTrigger>
            <TabTrigger value="workflow" translate="no">
              perf.yml
            </TabTrigger>
          </TabsList>
          <TabPanel value="output" className="mt-vesper-4">
            <CodeBlock lang="ansi" aria-label="kiln diff output">
              {DIFF_OUTPUT}
            </CodeBlock>
          </TabPanel>
          <TabPanel value="workflow" className="mt-vesper-4">
            <CodeBlock
              lang="yaml"
              showLineNumbers
              aria-label="GitHub Actions workflow, .github/workflows/perf.yml"
            >
              {WORKFLOW}
            </CodeBlock>
          </TabPanel>
        </TabsRoot>
      </Container>
    </Section>
  );
}
