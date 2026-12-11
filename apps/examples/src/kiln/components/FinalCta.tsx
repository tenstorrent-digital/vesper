import { ArrowRight, SocialGitHub } from "@tenstorrent/vesper/icons";
import { Snippet } from "@tenstorrent/vesper/snippet";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { Typography } from "@tenstorrent/vesper/typography";

import { INSTALL, LINKS } from "../links";
import { Container, Section } from "./Layout";

const COMMANDS = `${INSTALL}
kiln record python train.py
kiln view`;

export function FinalCta() {
  return (
    <Section labelledBy="install">
      <Container>
        <div className="bg-vesper-dot-pattern-secondary grid items-center gap-vesper-10 rounded-vesper-6 border border-vesper-border-tertiary px-vesper-6 py-vesper-12 sm:px-vesper-12 sm:py-vesper-16 lg:grid-cols-2 lg:gap-vesper-16">
          <div className="flex flex-col gap-vesper-4">
            <Typography
              as="h2"
              id="install"
              variant="heading-2xl"
              className="type-fluid-cta"
            >
              Profile your next run.
            </Typography>
            <Typography
              variant="copy-lg"
              className="max-w-md text-vesper-text-secondary"
            >
              3 commands from install to your first trace. Most people find
              something worth fixing in the first one.
            </Typography>
          </div>

          <div className="flex flex-col items-start gap-vesper-5">
            <Snippet
              variant="contrast"
              aria-label="Install and record commands"
              translate="no"
              className="w-full gap-vesper-4"
            >
              {COMMANDS}
            </Snippet>
            <div className="flex flex-wrap gap-x-vesper-8 gap-y-vesper-3">
              <TextButton
                as="a"
                href={LINKS.docs}
                className="tap-area"
                iconRight={<ArrowRight aria-hidden="true" />}
              >
                Read the docs
              </TextButton>
              <TextButton
                as="a"
                href={LINKS.github}
                variant="subtle"
                className="tap-area"
                iconLeft={<SocialGitHub aria-hidden="true" />}
              >
                GitHub
              </TextButton>
            </div>
          </div>
        </div>
      </Container>
    </Section>
  );
}
