import type { Metadata } from "next";

import Image from "next/image";

import { Material } from "@tenstorrent/vesper/material";
import { Typography } from "@tenstorrent/vesper/typography";

import { EXAMPLES, type Example } from "@/lib/examples";
import { getMetadata } from "@/lib/metadata";

export const metadata: Metadata = getMetadata({
  title: "Examples",
  description: "Example apps built with the Vesper design system.",
  path: "/examples",
});

export default function Page() {
  return (
    <main className="gap-vesper-16 flex w-full flex-col">
      <div className="component-grid-header">
        <Typography variant="heading-2xl" as="h1">
          Examples
        </Typography>
        <Typography
          variant="copy-md"
          className="mt-vesper-8 text-vesper-text-secondary"
        >
          Example apps built with the Vesper design system.
        </Typography>
      </div>
      <ul className="gap-vesper-4 m-0 grid list-none grid-cols-1 p-0 md:grid-cols-2 xl:grid-cols-3">
        {EXAMPLES.map((example, index) => (
          <li key={example.path} className="flex min-w-0">
            <ExampleCell example={example} eager={index < 3} />
          </li>
        ))}
      </ul>
    </main>
  );
}

/**
 * links with a plain `<a>`: the examples are a separate next.js zone, and
 * `<Link>` only navigates within one zone
 */
function ExampleCell({
  example,
  eager,
}: {
  example: Example;
  /** loads the previews right away, for the cells above the fold */
  eager: boolean;
}) {
  const preview = `/images/examples/${example.path}`;

  return (
    <Material
      as="a"
      href={`/examples/${example.path}`}
      variant="interactive"
      className="gap-vesper-4 p-vesper-4 flex w-full min-w-0 flex-col no-underline"
    >
      <Image
        src={`${preview}-light.webp`}
        alt=""
        width={960}
        height={600}
        loading={eager ? "eager" : "lazy"}
        className="border-vesper-border-tertiary rounded-vesper-2 vesper-dark:hidden aspect-[16/10] h-auto w-full border object-cover object-top"
      />
      <Image
        src={`${preview}-dark.webp`}
        alt=""
        width={960}
        height={600}
        loading={eager ? "eager" : "lazy"}
        className="border-vesper-border-tertiary rounded-vesper-2 vesper-dark:block hidden aspect-[16/10] h-auto w-full border object-cover object-top"
      />
      <span className="gap-vesper-1 flex flex-col">
        <Typography as="h2" variant="copy-md-bold">
          {example.name}
        </Typography>
        <Typography
          as="span"
          variant="copy-sm"
          className="text-vesper-text-secondary"
        >
          {example.description}
        </Typography>
      </span>
    </Material>
  );
}
