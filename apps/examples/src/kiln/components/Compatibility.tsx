import type { ReactNode } from "react";

import {
  ArrowRight,
  Blackhole,
  Galaxy,
  TTForge,
  TTMetalium,
  TTNN,
  TTXLA,
  Wormhole,
} from "@tenstorrent/vesper/icons";
import { Tag } from "@tenstorrent/vesper/tag";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { Typography } from "@tenstorrent/vesper/typography";

import { LINKS } from "../links";
import { Container, Section, SectionHeading } from "./Layout";

interface Item {
  name: string;
  icon?: ReactNode;
  note?: string;
}

const hidden = { "aria-hidden": true } as const;

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: "Frameworks",
    items: [
      { name: "PyTorch" },
      { name: "JAX" },
      { name: "ONNX Runtime", note: "beta" },
    ],
  },
  {
    title: "Tenstorrent software",
    items: [
      { name: "TT-Forge", icon: <TTForge {...hidden} /> },
      { name: "TT-XLA", icon: <TTXLA {...hidden} /> },
      { name: "TT-NN", icon: <TTNN {...hidden} /> },
      { name: "TT-Metalium", icon: <TTMetalium {...hidden} /> },
    ],
  },
  {
    title: "Hardware",
    items: [
      { name: "Wormhole n150, n300", icon: <Wormhole {...hidden} /> },
      { name: "Blackhole p100, p150", icon: <Blackhole {...hidden} /> },
      { name: "Galaxy", icon: <Galaxy {...hidden} />, note: "up to 32 chips" },
      { name: "NVIDIA GPUs", note: "beta, via CUPTI" },
    ],
  },
];

export function Compatibility() {
  return (
    <Section labelledBy="compatibility">
      <Container>
        <SectionHeading id="compatibility" title="Runs where your model runs">
          Kiln reads device counters directly, so it doesn’t care how your model
          got onto the chip. It needs Python 3.10 or newer on Linux x86_64.
        </SectionHeading>

        <div className="mt-vesper-12 grid gap-vesper-10 md:grid-cols-3">
          {GROUPS.map((group) => (
            <div key={group.title} className="flex flex-col gap-vesper-4">
              <Typography
                as="h3"
                variant="label-md"
                className="text-vesper-text-tertiary"
              >
                {group.title}
              </Typography>
              <ul className="flex flex-wrap gap-vesper-2">
                {group.items.map((item) => (
                  <li key={item.name}>
                    <Tag size="lg" icon={item.icon}>
                      <span translate="no">{item.name}</span>
                      {item.note && (
                        <span className="ml-vesper-2 text-vesper-text-tertiary">
                          {item.note}
                        </span>
                      )}
                    </Tag>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <TextButton
          as="a"
          href={`${LINKS.docs}/compatibility`}
          iconRight={<ArrowRight aria-hidden="true" />}
          className="tap-area mt-vesper-10"
        >
          Full compatibility matrix
        </TextButton>
      </Container>
    </Section>
  );
}
