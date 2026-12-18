import { type ReactNode, useEffect, useState } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Choicebox } from "@tenstorrent/vesper/choicebox";
import { FormInputMessage } from "@tenstorrent/vesper/form-input-message";
import { Material } from "@tenstorrent/vesper/material";
import { Select } from "@tenstorrent/vesper/select";
import { TextArea } from "@tenstorrent/vesper/text-area";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { addToast } from "@tenstorrent/vesper/toast";
import { Typography } from "@tenstorrent/vesper/typography";

import { Container, PageHeader, TrackSwatch } from "../components/ui";
import { TRACKS, type TrackId } from "../data/schedule";
import { CFP_CLOSES, splitDuration, useNow } from "../lib/clock";

const TOPICS: Record<TrackId, string[]> = {
  compilers: [
    "New IRs and dialects",
    "Fusion and scheduling",
    "Dynamic shapes",
    "Testing and debugging miscompiles",
  ],
  kernels: [
    "Attention and matmul variants",
    "Low-precision formats",
    "Autotuning",
    "Portable kernels across vendors",
  ],
  hardware: [
    "Memory hierarchies",
    "Interconnects and scale-out",
    "Bring-up stories",
    "Power and thermals",
  ],
  systems: [
    "Profilers and trace tools",
    "Collectives",
    "Serving runtimes",
    "Framework integration",
  ],
};

const FORMATS = [
  {
    value: "talk",
    label: "Talk, 30 minutes",
    description: "Hall A, recorded. Leave 5 minutes for questions.",
  },
  {
    value: "lightning",
    label: "Lightning talk, 10 minutes",
    description: "Room B. One idea, one demo, no questions.",
  },
  {
    value: "workshop",
    label: "Workshop, 90 minutes",
    description: "Room B, up to 40 people with laptops.",
  },
];

/** dates on the CFP's way to the conference, as days since Jan 1 2026 */
const MILESTONES = [
  { label: "Opened", date: "May 1", day: 120 },
  { label: "Closes", date: "June 12", day: 162 },
  { label: "Decisions", date: "July 10", day: 190 },
  { label: "Final schedule", date: "August 7", day: 218 },
  { label: "Conference", date: "September 17", day: 259 },
];

const MIN_ABSTRACT = 200;
const MAX_ABSTRACT = 1200;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function Cfp() {
  const time = useNow(15_000);
  const left = splitDuration(CFP_CLOSES - time);
  const closed = time >= CFP_CLOSES;
  // the phone's sticky submit bar steps aside once the form itself is on screen
  const [formInView, setFormInView] = useState(false);
  useEffect(() => {
    // once the CFP closes there's no form to watch
    const form = closed ? null : document.getElementById("proposal-form");
    if (!form) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => setFormInView(entry.isIntersecting),
      {
        rootMargin: "0px 0px -20% 0px",
      },
    );
    observer.observe(form);
    return () => observer.disconnect();
  }, [closed]);

  return (
    <Container>
      <PageHeader
        title="Call for proposals"
        facts="Talks, lightning talks and workshops for Kernel Conf 2026"
      />

      <div className="grid gap-vesper-16 lg:grid-cols-[1fr_28rem]">
        <div className="flex min-w-0 flex-col gap-vesper-20">
          <section
            aria-label="Time left to submit"
            className="flex flex-col gap-vesper-8"
          >
            <div className="flex flex-col gap-vesper-2">
              <Typography
                variant="label-sm"
                className="text-vesper-text-tertiary"
              >
                {closed ? "Closed" : "Closes in"}
              </Typography>
              <Typography
                as="p"
                variant="display-lg"
                className="countdown flex items-baseline gap-x-vesper-3 whitespace-nowrap tabular-nums !leading-vesper-none md:gap-x-vesper-6"
                role="timer"
                aria-label={`${left.days} days, ${left.hours} hours and ${left.minutes} minutes left`}
              >
                {(
                  [
                    [left.days, "d"],
                    [left.hours, "h"],
                    [left.minutes, "m"],
                  ] as const
                ).map(([value, unit], i) => (
                  <span key={unit} className="whitespace-nowrap">
                    {i === 0 ? value : String(value).padStart(2, "0")}
                    <Typography
                      as="span"
                      variant="heading-md"
                      className="ml-vesper-1 text-vesper-text-tertiary"
                    >
                      {unit}
                    </Typography>
                  </span>
                ))}
              </Typography>
              <Typography
                variant="copy-md"
                className="text-vesper-text-secondary"
              >
                Friday, June 12 at 11:59&nbsp;PM Toronto time. We reply to
                everyone by July 10.
              </Typography>
            </div>
            <Milestones now={time} />
          </section>

          <div className="flex flex-col gap-vesper-16">
            <section className="flex flex-col gap-vesper-6">
              <Typography as="h2" variant="heading-md">
                What we're looking for
              </Typography>
              <Typography
                variant="copy-md"
                className="max-w-[62ch] leading-vesper-normal text-vesper-text-secondary"
              >
                Talks from people who build the thing they're talking about.
                Failures and measurements beat roadmaps. First-time speakers are
                welcome, and we'll pair you with a past speaker for a rehearsal
                if you want one.
              </Typography>
              <div className="grid gap-x-vesper-10 gap-y-vesper-8 sm:grid-cols-2">
                {TRACKS.map((track) => (
                  <div key={track.id} className="flex flex-col gap-vesper-2">
                    <Typography
                      as="h3"
                      variant="copy-md-bold"
                      className="flex items-center gap-vesper-2"
                    >
                      <TrackSwatch track={track.id} />
                      {track.name}
                    </Typography>
                    <ul className="flex flex-col gap-vesper-1">
                      {TOPICS[track.id].map((topic) => (
                        <Typography
                          as="li"
                          key={topic}
                          variant="copy-sm"
                          className="text-vesper-text-secondary"
                        >
                          {topic}
                        </Typography>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>

            <section className="flex flex-col gap-vesper-6">
              <Typography as="h2" variant="heading-md">
                What speakers get
              </Typography>
              <dl className="grid max-w-[44rem] grid-cols-[max-content_1fr] gap-x-vesper-6 gap-y-vesper-3">
                {[
                  [
                    "Ticket",
                    "A free ticket, plus one for a colleague if you're running a workshop",
                  ],
                  ["Hotel", "Two nights at the Harbour Line Hotel"],
                  [
                    "Travel",
                    "Up to $1,200 for speakers whose employer won't cover it",
                  ],
                  [
                    "Rehearsal",
                    "A video call with a past speaker, if you'd like one",
                  ],
                ].map(([term, value]) => (
                  <div key={term} className="contents">
                    <Typography
                      as="dt"
                      variant="copy-md"
                      className="text-vesper-text-tertiary"
                    >
                      {term}
                    </Typography>
                    <Typography as="dd" variant="copy-md">
                      {value}
                    </Typography>
                  </div>
                ))}
              </dl>
            </section>
          </div>
        </div>
        <div className="lg:sticky lg:top-vesper-24 lg:self-start">
          {closed ? (
            <Material
              variant="outlined"
              className="flex flex-col gap-vesper-3 p-vesper-6"
            >
              <Typography as="h2" variant="heading-sm">
                Submissions are closed
              </Typography>
              <Typography
                variant="copy-sm"
                className="text-vesper-text-secondary"
              >
                Thanks to everyone who submitted. Decisions go out by July 10.
              </Typography>
            </Material>
          ) : (
            <ProposalForm />
          )}
        </div>
      </div>
      {!closed && !formInView && (
        <div className="bottom-bar sticky bottom-0 z-[5] -mx-vesper-4 mt-vesper-10 flex items-center justify-between gap-vesper-4 border-t border-vesper-border-tertiary bg-vesper-background-primary px-vesper-4 pt-vesper-3 pb-[calc(var(--vesper-spacing-3)+env(safe-area-inset-bottom))] md:hidden">
          <Typography
            as="span"
            variant="label-sm"
            className="tabular-nums text-vesper-text-secondary"
          >
            Closes in {left.days}d {left.hours}h
          </Typography>
          <Button
            size="md"
            onClick={() => {
              document
                .getElementById("proposal-heading")
                ?.scrollIntoView({ block: "start" });
              document
                .getElementById("cfp-title")
                ?.focus({ preventScroll: true });
            }}
          >
            Submit proposal
          </Button>
        </div>
      )}
    </Container>
  );
}

function Milestones({ now }: { now: number }) {
  const first = MILESTONES[0].day;
  const last = MILESTONES.at(-1)!.day;
  const today = (now - Date.parse("2026-01-01T00:00:00-05:00")) / 86_400_000;
  const at = (day: number) => ((day - first) / (last - first)) * 100;
  const pos = Math.min(100, Math.max(0, at(today)));
  return (
    <div
      className="relative mt-vesper-4 mb-vesper-12 md:mb-vesper-8 lg:mr-vesper-8"
      aria-label="CFP timeline"
      // drawn with elements and read as one picture, which an <img> can't be
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="img"
    >
      <div className="relative h-vesper-1 rounded-vesper-half bg-vesper-tint-neutral-200">
        <div
          className="absolute inset-y-0 left-0 rounded-vesper-half bg-vesper-text-primary"
          style={{ width: `${pos}%` }}
        />
      </div>
      {MILESTONES.map((milestone, i) => (
        <div
          key={milestone.label}
          className={`absolute top-0 flex flex-col gap-vesper-1 ${i === 0 ? "" : i === MILESTONES.length - 1 ? "-translate-x-full items-end" : "-translate-x-1/2 items-center"} ${i === 2 || i === 3 ? "max-md:hidden" : ""}`}
          style={{ left: `${at(milestone.day)}%` }}
        >
          <span
            className={`-mt-vesper-1 block size-vesper-3 rounded-full border-2 border-vesper-background-primary ${milestone.day <= today ? "bg-vesper-text-primary" : "bg-vesper-tint-neutral-400"}`}
          />
          <Typography
            as="span"
            variant="label-sm"
            className="mt-vesper-1 whitespace-nowrap"
          >
            {milestone.label}
          </Typography>
          <Typography
            as="span"
            variant="label-xs"
            className="whitespace-nowrap text-vesper-text-tertiary"
          >
            {milestone.date}
          </Typography>
        </div>
      ))}
    </div>
  );
}

interface Proposal {
  title: string;
  format: string;
  track: string | null;
  abstract: string;
  name: string;
  email: string;
}

const EMPTY: Proposal = {
  title: "",
  format: "talk",
  track: null,
  abstract: "",
  name: "",
  email: "",
};

function ProposalForm() {
  const [form, setForm] = useState<Proposal>(EMPTY);
  const [tried, setTried] = useState(false);
  const [sent, setSent] = useState<Proposal | null>(null);
  const set = <K extends keyof Proposal>(key: K, value: Proposal[K]) =>
    setForm((current) => ({ ...current, [key]: value }));

  const errors = {
    title: !form.title.trim() ? "Give your proposal a title." : null,
    track: !form.track ? "Pick the track it fits best." : null,
    abstract:
      form.abstract.trim().length < MIN_ABSTRACT
        ? `Write at least ${MIN_ABSTRACT} characters.`
        : null,
    name: !form.name.trim() ? "Enter your name." : null,
    email: !EMAIL.test(form.email) ? "Enter a valid email address." : null,
  };
  const show = (key: keyof typeof errors) => (tried ? errors[key] : null);

  if (sent) {
    return (
      <Material
        variant="outlined"
        className="flex flex-col gap-vesper-4 p-vesper-6"
      >
        <Typography as="h2" variant="heading-sm">
          Proposal received
        </Typography>
        <Typography variant="copy-sm" className="text-vesper-text-secondary">
          “{sent.title}” is in. We sent a copy to {sent.email}, and you can edit
          it from that email until the deadline.
        </Typography>
        <Button
          variant="tertiary"
          className="self-start"
          onClick={() => {
            setSent(null);
            setForm(EMPTY);
            setTried(false);
          }}
        >
          Submit another
        </Button>
      </Material>
    );
  }

  return (
    <Material variant="outlined" className="p-vesper-6">
      <form
        noValidate
        id="proposal-form"
        className="flex flex-col gap-vesper-6"
        aria-labelledby="proposal-heading"
        onSubmit={(event) => {
          event.preventDefault();
          setTried(true);
          if (Object.values(errors).some(Boolean)) {
            const first = Object.entries(errors).find(
              ([, error]) => error,
            )?.[0];
            const field = document.getElementById(`cfp-${first}`);
            field?.scrollIntoView({ block: "center" });
            field?.focus({ preventScroll: true });
            return;
          }
          setSent(form);
          addToast({
            variant: "success",
            content: "Proposal submitted",
            timeout: 5000,
          });
        }}
      >
        <Typography as="h2" id="proposal-heading" variant="heading-sm">
          Submit a proposal
        </Typography>

        <Field id="cfp-title" label="Title" error={show("title")}>
          <TextInput
            id="cfp-title"
            value={form.title}
            placeholder="e.g. Fusing attention on a dataflow chip"
            variant={show("title") ? "error" : "default"}
            aria-describedby={show("title") ? "cfp-title-error" : undefined}
            onChange={(event) => set("title", event.target.value)}
          />
        </Field>

        <fieldset className="flex flex-col gap-vesper-2">
          <Typography as="legend" variant="label-sm" className="mb-vesper-2">
            Format
          </Typography>
          <Choicebox
            name="format"
            options={FORMATS}
            value={form.format}
            onChange={(value) => set("format", value)}
          />
        </fieldset>

        <Field id="cfp-track" label="Track" error={show("track")}>
          <Select
            id="cfp-track"
            placeholder="Choose a track"
            options={TRACKS.map((track) => ({
              value: track.id,
              label: track.name,
            }))}
            value={form.track}
            variant={show("track") ? "error" : "default"}
            aria-describedby={show("track") ? "cfp-track-error" : undefined}
            onValueChange={(value) => set("track", value)}
          />
        </Field>

        <Field
          id="cfp-abstract"
          label="Abstract"
          error={show("abstract")}
          help={
            <span className="flex justify-between gap-vesper-4">
              <span>What will people learn, and what did you measure?</span>
              <span className="whitespace-nowrap tabular-nums">
                {form.abstract.trim().length < MIN_ABSTRACT
                  ? `${MIN_ABSTRACT - form.abstract.trim().length} more characters needed`
                  : `${form.abstract.length} of ${MAX_ABSTRACT} characters`}
              </span>
            </span>
          }
        >
          <TextArea
            id="cfp-abstract"
            value={form.abstract}
            height={160}
            maxLength={MAX_ABSTRACT}
            variant={show("abstract") ? "error" : "default"}
            aria-describedby={
              show("abstract") ? "cfp-abstract-error" : "cfp-abstract-help"
            }
            onChange={(event) => set("abstract", event.target.value)}
          />
        </Field>

        <div className="grid gap-vesper-6 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
          <Field id="cfp-name" label="Your name" error={show("name")}>
            <TextInput
              id="cfp-name"
              value={form.name}
              autoComplete="name"
              placeholder="Ada Lovelace"
              variant={show("name") ? "error" : "default"}
              aria-describedby={show("name") ? "cfp-name-error" : undefined}
              onChange={(event) => set("name", event.target.value)}
            />
          </Field>
          <Field id="cfp-email" label="Email" error={show("email")}>
            <TextInput
              id="cfp-email"
              type="email"
              value={form.email}
              autoComplete="email"
              placeholder="ada@example.com"
              variant={show("email") ? "error" : "default"}
              aria-describedby={show("email") ? "cfp-email-error" : undefined}
              onChange={(event) => set("email", event.target.value)}
            />
          </Field>
        </div>

        <div className="flex flex-col gap-vesper-3 sm:flex-row sm:items-center">
          <Button type="submit" className="w-full sm:w-auto">
            Submit proposal
          </Button>
          {tried && Object.values(errors).some(Boolean) && (
            <Typography
              as="output"
              variant="copy-sm"
              className="text-vesper-text-error"
            >
              {Object.values(errors).filter(Boolean).length} fields need
              attention
            </Typography>
          )}
        </div>
      </form>
    </Material>
  );
}

function Field({
  id,
  label,
  error,
  help,
  children,
}: {
  id: string;
  label: string;
  error: string | null;
  help?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-vesper-2">
      <Typography as="label" htmlFor={id} variant="label-sm">
        {label}
      </Typography>
      {children}
      {error ? (
        <FormInputMessage id={`${id}-error`} variant="error" size="lg">
          {error}
        </FormInputMessage>
      ) : (
        help && (
          <Typography
            id={`${id}-help`}
            variant="copy-xs"
            className="text-vesper-text-secondary"
          >
            {help}
          </Typography>
        )
      )}
    </div>
  );
}
