import { Button } from "@tenstorrent/vesper/button";
import { Typography } from "@tenstorrent/vesper/typography";

import { Container, PageHeader } from "../components/ui";
import { withBase } from "../lib/router";

const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: "The short version",
    body: [
      "Kernel Conf is for everyone who wants to learn about AI compilers, kernels and hardware, whatever their background. Be kind, assume good faith, and remember that the person you're talking to may know less or more than you about the thing you're discussing.",
      "Harassment isn't welcome at the conference, at the reception, or in any online space we run. This applies to attendees, speakers, sponsors, volunteers and staff.",
    ],
  },
  {
    title: "What counts as harassment",
    body: [
      "Offensive comments about gender, gender identity, sexual orientation, disability, appearance, body size, race, ethnicity, age, religion or nationality; deliberate intimidation; stalking or following; photographing or recording people who've asked you not to; sustained disruption of talks; unwelcome physical contact or sexual attention.",
      "Talks and slides are held to the same standard. Sponsors may not use sexualized images or activities.",
    ],
  },
  {
    title: "How to report",
    body: [
      "Find any volunteer in a teal lanyard, come to the registration desk, or email conduct@kernelconf.dev. During the conference you can also call or text +1 416 555 0142, which reaches the two people on duty.",
      "You can report anonymously. We'll listen, write down what happened, and ask what you'd like us to do. We won't share your name without your permission.",
    ],
  },
  {
    title: "What happens next",
    body: [
      "We may warn the person, remove them from the conference without a refund, or ban them from future events. We'll tell you what we decided. If you'd like, we'll walk you to a taxi, contact venue security or local police, or find you a quiet place to be.",
      "We publish an anonymized summary of reports and outcomes within a month of the conference.",
    ],
  },
];

export function Conduct() {
  return (
    <Container>
      <PageHeader
        title="Code of conduct"
        facts="Applies to everyone at Kernel Conf and in its online spaces"
      />
      <div className="grid gap-vesper-12 lg:grid-cols-[minmax(0,70ch)_20rem] lg:justify-between">
        <article className="flex max-w-[70ch] flex-col gap-vesper-12">
          {SECTIONS.map((section) => (
            <section key={section.title} className="flex flex-col gap-vesper-4">
              <Typography as="h2" variant="heading-md">
                {section.title}
              </Typography>
              {section.body.map((paragraph) => (
                <Typography
                  key={paragraph.slice(0, 24)}
                  variant="copy-md"
                  className="leading-vesper-normal text-vesper-text-secondary"
                >
                  {paragraph}
                </Typography>
              ))}
            </section>
          ))}
        </article>
        <aside className="order-first lg:order-last lg:sticky lg:top-vesper-24 lg:self-start">
          <div className="flex flex-col gap-vesper-4">
            <Typography as="h2" variant="copy-md-bold">
              Reach the conduct team
            </Typography>
            <div className="flex gap-vesper-2 lg:hidden">
              <Button
                as="a"
                href="tel:+14165550142"
                variant="tertiary"
                className="flex-1"
              >
                Call or text
              </Button>
              <Button
                as="a"
                href="mailto:conduct@kernelconf.dev"
                variant="tertiary"
                className="flex-1"
              >
                Email
              </Button>
            </div>
            <dl className="grid grid-cols-[max-content_1fr] gap-x-vesper-4 gap-y-vesper-3">
              <Typography
                as="dt"
                variant="copy-sm"
                className="text-vesper-text-tertiary"
              >
                Email
              </Typography>
              <Typography as="dd" variant="copy-sm">
                <a className="prose-link" href="mailto:conduct@kernelconf.dev">
                  conduct@kernelconf.dev
                </a>
              </Typography>
              <Typography
                as="dt"
                variant="copy-sm"
                className="text-vesper-text-tertiary"
              >
                Phone
              </Typography>
              <Typography as="dd" variant="copy-sm" className="tabular-nums">
                <a className="prose-link" href="tel:+14165550142">
                  +1 416 555 0142
                </a>
              </Typography>
              <Typography
                as="dt"
                variant="copy-sm"
                className="text-vesper-text-tertiary"
              >
                In person
              </Typography>
              <Typography as="dd" variant="copy-sm">
                Registration desk, or anyone in a teal lanyard
              </Typography>
            </dl>
          </div>
        </aside>
      </div>
    </Container>
  );
}

export function NotFound() {
  return (
    <Container>
      <PageHeader
        title="Page not found"
        facts="That address doesn't match any page on this site."
      />
      <Typography variant="copy-md">
        <a className="prose-link" href={withBase("/")}>
          Go to the home page
        </a>
      </Typography>
    </Container>
  );
}
