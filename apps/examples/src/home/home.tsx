import { Material } from "@tenstorrent/vesper/material";
import { ThemeSwitcher } from "@tenstorrent/vesper/theme-switcher";
import { Typography } from "@tenstorrent/vesper/typography";

import { AppLogo, LogoRow } from "../shared/app-logo";
import { EXAMPLES_PATH, examplePath } from "../shared/paths";
import { EXAMPLES, type Example } from "./examples";

const SECTIONS: { origin: Example["origin"]; title: string; facts: string }[] =
  [
    {
      origin: "skill",
      title: "Built with the design skill",
      facts:
        "Agents built these with Vesper and its build-with-vesper skill, then reviewed their screenshots in rounds.",
    },
    {
      origin: "lab",
      title: "From the design lab",
      facts:
        "Agents first built these with no design guidance. Rounds of critique reworked them, and the skill's rules came from those rounds.",
    },
  ];

/** The examples index lists every example app and links to its path. */
export function Home() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-vesper-border-tertiary pr-vesper-5 flex items-center justify-between border-b">
        <LogoRow>
          <AppLogo name="Vesper examples" href={EXAMPLES_PATH} />
        </LogoRow>
        <ThemeSwitcher size="lg" />
      </header>
      <main className="px-vesper-5 py-vesper-12 lg:px-vesper-8 mx-auto w-full max-w-[90rem]">
        <Typography as="h1" variant="heading-lg">
          Examples
        </Typography>
        <Typography
          variant="copy-md"
          className="mt-vesper-2 text-vesper-text-secondary"
        >
          {EXAMPLES.length} apps built with Vesper, each running at its own
          path.
        </Typography>
        {SECTIONS.map((section) => (
          <section
            key={section.origin}
            aria-labelledby={`${section.origin}-title`}
            className="mt-vesper-16 gap-vesper-6 flex flex-col"
          >
            <div className="gap-vesper-1 flex flex-col">
              <Typography
                as="h2"
                id={`${section.origin}-title`}
                variant="heading-sm"
              >
                {section.title}
              </Typography>
              <Typography
                variant="copy-sm"
                className="text-vesper-text-secondary max-w-[70ch]"
              >
                {section.facts}
              </Typography>
            </div>
            <ul className="gap-vesper-6 m-0 grid list-none grid-cols-1 p-0 sm:grid-cols-2 xl:grid-cols-3">
              {EXAMPLES.filter(
                (example) => example.origin === section.origin,
              ).map((example) => (
                <li key={example.path} className="flex">
                  <ExampleCard example={example} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </div>
  );
}

function ExampleCard({ example }: { example: Example }) {
  return (
    <Material
      as="a"
      href={examplePath(example.path)}
      variant="interactive"
      className="flex w-full flex-col overflow-hidden no-underline"
    >
      {/* a preview in each theme, shown with the page's theme */}
      <img
        src={`${EXAMPLES_PATH}/previews/${example.path}-light.webp`}
        alt=""
        width={960}
        height={600}
        loading="lazy"
        className="border-vesper-border-tertiary vesper-dark:hidden aspect-[16/10] h-auto w-full border-b object-cover object-top"
      />
      <img
        src={`${EXAMPLES_PATH}/previews/${example.path}-dark.webp`}
        alt=""
        width={960}
        height={600}
        loading="lazy"
        className="border-vesper-border-tertiary vesper-dark:block hidden aspect-[16/10] h-auto w-full border-b object-cover object-top"
      />
      <span className="gap-vesper-1 p-vesper-4 flex flex-col">
        <Typography as="h3" variant="heading-xs">
          {example.name}
        </Typography>
        <Typography
          as="span"
          variant="copy-sm"
          className="text-vesper-text-secondary"
        >
          {example.description}
        </Typography>
        <Typography
          as="span"
          variant="label-xs"
          className="mt-vesper-2 text-vesper-text-tertiary"
        >
          {example.kind}
        </Typography>
      </span>
    </Material>
  );
}
