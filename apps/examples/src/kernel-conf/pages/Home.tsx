import { useState } from "react";

import { Accordion } from "@tenstorrent/vesper/accordion";
import { Button } from "@tenstorrent/vesper/button";
import { ArrowRight } from "@tenstorrent/vesper/icons";
import { Material } from "@tenstorrent/vesper/material";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { Typography } from "@tenstorrent/vesper/typography";

import { Trace } from "../components/Trace";
import { TraceReadout } from "../components/TraceReadout";
import { TrackLegend } from "../components/TrackLegend";
import { ArrowLink, Container, TrackSwatch } from "../components/ui";
import {
  DAYS,
  SESSIONS,
  type TrackId,
  formatTime,
  isTalk,
  roomById,
  trackById,
} from "../data/schedule";
import { speakerById } from "../data/speakers";
import { RUNNING_LOW, SPONSORS, TIERS, money } from "../data/tickets";
import {
  CFP_CLOSES,
  SALES_CLOSE,
  eventDayAt,
  splitDuration,
  torontoParts,
  useNow,
} from "../lib/clock";
import { linkProps, useSetParams, withBase } from "../lib/router";
import { useSaved } from "../lib/saved";
import { NowBoard } from "./Schedule";

const AUDIENCES: { track: TrackId; line: string; picks: string[] }[] = [
  {
    track: "compilers",
    line: "IRs, lowering and fusion, from people who maintain the passes.",
    picks: ["d1-mlir-tiling", "d1-fusion", "d2-graph-capture"],
  },
  {
    track: "kernels",
    line: "Matmul, attention and quantized math, with the traces to prove it.",
    picks: ["d1-sparse-attention", "d1-autotuning", "d2-quant"],
  },
  {
    track: "hardware",
    line: "Memory systems, interconnects and bring-up, told to software people.",
    picks: ["d1-noc", "d1-sram", "d2-thermal"],
  },
  {
    track: "systems",
    line: "Profilers, collectives and memory planning at scale.",
    picks: ["d1-ws-profiling", "d1-collectives", "d2-memory-planning"],
  },
];

const FAQ = [
  {
    q: "I'm not a compiler engineer. Will I follow the talks?",
    a: "Every session is marked Introductory, Intermediate or Deep dive. Both keynotes and about a third of the talks assume no compiler background, and the Thursday morning workshop starts from an empty file.",
  },
  {
    q: "Are the talks recorded?",
    a: "Every talk in Hall A is recorded and published within two weeks. Workshops and lightning talks in Room B aren't recorded.",
  },
  {
    q: "Do I need to sign up for workshops?",
    a: "No. Workshop seats are first come at the door, and the seat count is on each session. Arrive five minutes early for the popular ones.",
  },
  {
    q: "Can my company pay by invoice?",
    a: "Yes, for five or more tickets. Email hello@kernelconf.dev with the number of seats and your billing details, and we'll hold the seats for 14 days.",
  },
  {
    q: "Can I transfer or refund my ticket?",
    a: "Transfers to a colleague are free until September 10. Refunds are available until August 17, minus a $25 fee.",
  },
  {
    q: "Is there financial aid?",
    a: "We have 40 free tickets for people who couldn't otherwise attend, with travel support for some. Apply by July 15 at hello@kernelconf.dev.",
  },
];

export function Home() {
  const [hovered, setHovered] = useState<string | null>(null);
  const setParams = useSetParams();
  const saved = useSaved();
  const time = useNow(60_000);
  const left = splitDuration(CFP_CLOSES - time);
  const salesOpen = time < SALES_CLOSE;
  const today = eventDayAt(time);
  const { minutes } = torontoParts(time);
  const live = today !== null && minutes >= 8 * 60 && minutes <= 18 * 60 + 30;
  const cfpOpen = time < CFP_CLOSES;
  const regular = TIERS.find((tier) => tier.id === "regular")!;
  const lowest = Math.min(
    ...TIERS.filter((tier) => tier.sold < tier.total).map((tier) => tier.price),
  );

  return (
    <>
      {/* during the event, the answer comes first: what's on now */}
      {live && (
        <Container className="pt-vesper-8 md:pt-vesper-12">
          <NowBoard day={today} minutes={minutes} saved={saved} />
          <Material variant="outlined" className="mb-vesper-6 overflow-hidden">
            <TraceReadout
              sessionId={hovered}
              facts={`Today, ${DAYS[today - 1].long}`}
              className="border-b border-vesper-border-tertiary px-vesper-4 py-vesper-2 md:px-vesper-6"
            />
            <div className="px-vesper-4 pt-vesper-4 pb-vesper-5 md:px-vesper-6">
              <Trace
                label={`${DAYS[today - 1].long} drawn as a trace`}
                groups={[
                  {
                    lanes: [
                      { day: today, room: "hall-a" },
                      { day: today, room: "room-b" },
                    ],
                  },
                ]}
                activeId={hovered}
                onHover={setHovered}
                onSelect={(id) => setParams({ talk: id })}
                saved={saved}
                playhead={{ day: today, minutes }}
                you
              />
            </div>
          </Material>
          <ArrowLink href={`/schedule?day=${today}`} className="-mt-vesper-4">
            Full schedule for {DAYS[today - 1].long.split(",")[0]}
          </ArrowLink>
        </Container>
      )}

      {/* hero */}
      <Container
        className={live ? "pt-vesper-16" : "pt-vesper-16 md:pt-vesper-24"}
      >
        <Typography
          as="h1"
          variant={live ? "heading-xl" : "display-lg"}
          className={`max-w-[18ch] ${live ? "section-title" : "hero-title tracking-vesper-tight"}`}
        >
          Two days on the compilers, kernels and chips that run AI
        </Typography>
        <div className="mt-vesper-8 grid gap-vesper-10 lg:grid-cols-[1fr_20rem] lg:gap-vesper-16">
          <div className="flex flex-col gap-vesper-8">
            <Typography
              variant="copy-xl"
              className="max-w-[56ch] text-vesper-text-secondary"
            >
              Kernel Conf brings 600 engineers to Toronto for talks and hands-on
              workshops on open-source AI compilers, kernel programming and
              accelerator hardware, given by the people who write the code.
            </Typography>
            <div className="flex flex-wrap items-center gap-x-vesper-6 gap-y-vesper-4">
              {salesOpen ? (
                <>
                  <Button as="a" size="lg" {...linkProps("/tickets")}>
                    Buy ticket
                  </Button>
                  <TextButton
                    as="a"
                    iconRight={<ArrowRight width={16} height={16} />}
                    className="relative before:absolute before:-inset-y-3 before:inset-x-0 before:content-['']"
                    {...linkProps("/schedule")}
                  >
                    See the schedule
                  </TextButton>
                </>
              ) : (
                !live && (
                  <Button as="a" size="lg" {...linkProps("/schedule")}>
                    See the schedule
                  </Button>
                )
              )}
            </div>
          </div>
          <dl className="grid grid-cols-[max-content_1fr] content-start gap-x-vesper-6 gap-y-vesper-3 border-t border-vesper-border-tertiary pt-vesper-6 lg:border-t-0 lg:border-l lg:pt-vesper-1 lg:pl-vesper-8">
            {[
              ["When", "September 17–18, 2026"],
              ["Where", "Roundhouse Hall, Toronto"],
              ["Rooms", "Hall A and Room B"],
              [
                "Tickets",
                salesOpen
                  ? `From ${money(lowest)}`
                  : "Sales closed September 10",
              ],
            ].map(([term, value]) => (
              <div key={term} className="contents">
                <Typography
                  as="dt"
                  variant="copy-sm"
                  className="text-vesper-text-tertiary"
                >
                  {term}
                </Typography>
                <Typography as="dd" variant="copy-sm" className="tabular-nums">
                  {value}
                </Typography>
              </div>
            ))}
          </dl>
        </div>

        {/* the product: both days as a trace */}
        {!live && (
          <Material variant="outlined" className="mt-vesper-16 overflow-hidden">
            <TraceReadout
              sessionId={hovered}
              facts={`Thursday 08:00 to Friday 16:50 · 2 rooms · ${SESSIONS.filter(isTalk).length} sessions`}
              className="border-b border-vesper-border-tertiary px-vesper-4 py-vesper-3 md:px-vesper-6"
            />
            <div className="px-vesper-4 pt-vesper-4 pb-vesper-5 md:px-vesper-6 md:pt-vesper-5">
              <Trace
                label="Schedule for both days, drawn as a trace"
                animate
                activeId={hovered}
                onHover={setHovered}
                onSelect={(id) => setParams({ talk: id })}
                saved={saved}
                playhead={live ? { day: today, minutes } : null}
                groups={DAYS.map((day) => ({
                  label: day.long,
                  lanes: [
                    { day: day.id, room: "hall-a" },
                    { day: day.id, room: "room-b" },
                  ],
                }))}
              />
              <TrackLegend className="mt-vesper-4" />
            </div>
          </Material>
        )}
      </Container>

      {/* who it's for: the tracks, shown with their real talks */}
      <Container className="pt-vesper-32">
        <div className="flex flex-col gap-vesper-2">
          <Typography as="h2" variant="heading-xl" className="section-title">
            Pick your track
          </Typography>
          <Typography
            variant="copy-md"
            className="max-w-[56ch] text-vesper-text-secondary"
          >
            Four tracks share two rooms, so you can follow one or mix them. A
            few talks from each:
          </Typography>
        </div>
        <div className="mt-vesper-12 grid gap-x-vesper-16 gap-y-vesper-14 md:grid-cols-2">
          {AUDIENCES.map((audience) => {
            const count = SESSIONS.filter(
              (item) => isTalk(item) && item.track === audience.track,
            ).length;
            return (
              <section
                key={audience.track}
                className="flex flex-col gap-vesper-4"
                data-track={audience.track}
              >
                <div className="flex flex-col gap-vesper-2">
                  <Typography as="h3" variant="heading-sm">
                    <a
                      {...linkProps(`/schedule?track=${audience.track}`)}
                      className="group inline-flex items-center gap-vesper-2 rounded-vesper-half focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
                    >
                      <TrackSwatch track={audience.track} />
                      {trackById[audience.track].name}
                      <Typography
                        as="span"
                        variant="label-md"
                        className="tabular-nums text-vesper-text-tertiary"
                      >
                        {count} sessions
                      </Typography>
                      <ArrowRight
                        width={16}
                        height={16}
                        className="text-vesper-icon-tertiary transition-transform duration-vesper-fast group-hover:translate-x-0.5"
                      />
                    </a>
                  </Typography>
                  <Typography
                    variant="copy-md"
                    className="text-vesper-text-secondary"
                  >
                    {audience.line}
                  </Typography>
                </div>
                <ul className="flex flex-col border-t border-vesper-border-tertiary">
                  {audience.picks.map((id) => {
                    const session = SESSIONS.find((item) => item.id === id)!;
                    return (
                      <li
                        key={id}
                        className="border-b border-vesper-border-tertiary"
                      >
                        <a
                          href={withBase(`/?talk=${id}`)}
                          onClick={(event) => {
                            event.preventDefault();
                            setParams({ talk: id });
                          }}
                          className="hover-row -mx-vesper-2 grid grid-cols-[4.5rem_1fr] gap-vesper-3 rounded-vesper-2 px-vesper-2 py-vesper-3 focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
                        >
                          <Typography
                            as="span"
                            variant="copy-sm"
                            className="tabular-nums text-vesper-text-tertiary"
                          >
                            {DAYS[session.day - 1].short.split(" ")[0]}{" "}
                            {formatTime(session.start)}
                          </Typography>
                          <span className="flex min-w-0 flex-col gap-vesper-half">
                            <Typography as="span" variant="copy-sm-bold">
                              {session.title}
                            </Typography>
                            <Typography
                              as="span"
                              variant="copy-sm"
                              className="text-vesper-text-secondary"
                            >
                              {session.speakers
                                .map((sp) => speakerById[sp].name)
                                .join(", ")}
                              {session.room &&
                                ` · ${roomById[session.room].name}`}
                            </Typography>
                          </span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </Container>

      {/* tickets and CFP */}
      {salesOpen && (
        <section className="mt-vesper-32 bg-vesper-background-secondary py-vesper-24">
          <Container
            className={`grid gap-vesper-16 ${cfpOpen ? "lg:grid-cols-[1fr_24rem]" : ""}`}
          >
            <div className="flex flex-col gap-vesper-8">
              <div className="flex flex-col gap-vesper-2">
                <Typography
                  as="h2"
                  variant="heading-xl"
                  className="section-title"
                >
                  Tickets
                </Typography>
                <Typography
                  variant="copy-md"
                  className="max-w-[56ch] text-vesper-text-secondary"
                >
                  Every ticket covers both days, workshops, lunch and the
                  Thursday reception. Teams of five or more get 15% off regular
                  tickets.
                </Typography>
              </div>
              <ul className="flex flex-col border-t border-vesper-border-secondary">
                {TIERS.map((tier) => {
                  const remaining = tier.total - tier.sold;
                  return (
                    <li
                      key={tier.id}
                      className="grid grid-cols-[1fr_auto] items-baseline gap-x-vesper-6 gap-y-vesper-1 border-b border-vesper-border-secondary py-vesper-4 sm:grid-cols-[10rem_7rem_1fr]"
                    >
                      <Typography as="span" variant="copy-md-bold">
                        {tier.name}
                      </Typography>
                      <Typography
                        as="span"
                        variant="heading-sm"
                        className={`tabular-nums sm:text-left text-right ${remaining === 0 ? "text-vesper-text-tertiary" : ""}`}
                      >
                        {money(tier.price)}
                      </Typography>
                      <Typography
                        as="span"
                        variant="copy-sm"
                        className="col-span-2 tabular-nums text-vesper-text-secondary sm:col-span-1 sm:text-right"
                      >
                        {remaining === 0 ? (
                          "Sold out · waitlist open"
                        ) : (
                          <>
                            <span
                              className={
                                tier.sold / tier.total >= RUNNING_LOW
                                  ? "text-vesper-text-warning"
                                  : ""
                              }
                            >
                              {remaining} left
                            </span>{" "}
                            of {tier.total}
                          </>
                        )}
                      </Typography>
                    </li>
                  );
                })}
              </ul>
              <ArrowLink href="/tickets" className="self-start">
                Compare tickets
              </ArrowLink>
            </div>

            {cfpOpen && (
              <Material
                variant="outlined"
                className="flex flex-col gap-vesper-6 self-start bg-vesper-background-primary p-vesper-6"
              >
                <div className="flex flex-col gap-vesper-2">
                  <Typography as="h2" variant="heading-sm">
                    Call for proposals
                  </Typography>
                  <Typography
                    variant="copy-sm"
                    className="text-vesper-text-secondary"
                  >
                    Talks, lightning talks and workshops. Speakers get a free
                    ticket and two hotel nights.
                  </Typography>
                </div>
                <div>
                  <Typography
                    variant="label-sm"
                    className="text-vesper-text-tertiary"
                  >
                    Closes in
                  </Typography>
                  <p className="m-0 mt-vesper-2 flex items-baseline gap-vesper-3 tabular-nums">
                    <span>
                      <Typography as="span" variant="display-sm">
                        {left.days}
                      </Typography>
                      <Typography
                        as="span"
                        variant="heading-sm"
                        className="ml-vesper-1 text-vesper-text-tertiary"
                      >
                        d
                      </Typography>
                    </span>
                    <span>
                      <Typography as="span" variant="display-sm">
                        {left.hours}
                      </Typography>
                      <Typography
                        as="span"
                        variant="heading-sm"
                        className="ml-vesper-1 text-vesper-text-tertiary"
                      >
                        h
                      </Typography>
                    </span>
                  </p>
                  <Typography
                    variant="copy-sm"
                    className="mt-vesper-1 text-vesper-text-secondary"
                  >
                    Friday, June 12 at 11:59&nbsp;PM Toronto time
                  </Typography>
                </div>
                <ArrowLink href="/cfp" className="self-start">
                  Submit a proposal
                </ArrowLink>
              </Material>
            )}
          </Container>
        </section>
      )}

      {/* sponsors */}
      <Container className="pt-vesper-32">
        <div className="flex flex-col gap-vesper-2">
          <Typography as="h2" variant="heading-xl" className="section-title">
            Sponsors
          </Typography>
          <Typography
            variant="copy-md"
            className="max-w-[56ch] text-vesper-text-secondary"
          >
            Sponsors pay for the venue, recordings and financial aid. They don't
            get talk slots.{" "}
            <a className="prose-link" href="mailto:sponsors@kernelconf.dev">
              Ask about sponsoring
            </a>
            .
          </Typography>
        </div>
        <div className="mt-vesper-12 flex flex-col">
          {(["Host", "Gold", "Community"] as const).map((tier) => (
            <div
              key={tier}
              className="grid gap-vesper-4 border-t border-vesper-border-tertiary py-vesper-8 md:grid-cols-[10rem_1fr]"
            >
              <Typography
                as="h3"
                variant="label-sm"
                className="text-vesper-text-tertiary"
              >
                {tier}
              </Typography>
              <ul className="flex flex-wrap items-baseline gap-x-vesper-12 gap-y-vesper-4">
                {SPONSORS.filter((sponsor) => sponsor.tier === tier).map(
                  (sponsor) => (
                    <li
                      key={sponsor.name}
                      className="flex flex-col gap-vesper-1"
                    >
                      <Typography
                        as="span"
                        variant={
                          tier === "Host"
                            ? "heading-lg"
                            : tier === "Gold"
                              ? "heading-sm"
                              : "label-lg"
                        }
                        translate="no"
                        className={
                          tier === "Community"
                            ? "text-vesper-text-secondary"
                            : ""
                        }
                      >
                        {sponsor.name}
                      </Typography>
                      {sponsor.blurb && (
                        <Typography
                          as="span"
                          variant="copy-xs"
                          className="text-vesper-text-tertiary"
                        >
                          {sponsor.blurb}
                        </Typography>
                      )}
                    </li>
                  ),
                )}
              </ul>
            </div>
          ))}
        </div>
      </Container>

      {/* FAQ */}
      <Container className="pt-vesper-32">
        <div className="grid gap-vesper-10 lg:grid-cols-[4fr_8fr]">
          <div className="flex flex-col gap-vesper-3 lg:sticky lg:top-vesper-24 lg:self-start">
            <Typography as="h2" variant="heading-xl" className="section-title">
              Questions
            </Typography>
            <Typography
              variant="copy-md"
              className="text-vesper-text-secondary"
            >
              Something else? Email{" "}
              <a className="prose-link" href="mailto:hello@kernelconf.dev">
                hello@kernelconf.dev
              </a>{" "}
              or read the{" "}
              <a className="prose-link" {...linkProps("/conduct")}>
                code of conduct
              </a>
              .
            </Typography>
          </div>
          <div className="flex flex-col">
            {FAQ.map((item) => (
              <Accordion
                key={item.q}
                title={
                  <span className="text-left leading-vesper-snug">
                    {item.q}
                  </span>
                }
              >
                <Typography
                  variant="copy-md"
                  className="max-w-[65ch] pb-vesper-2 leading-vesper-normal text-vesper-text-secondary"
                >
                  {item.a}
                </Typography>
              </Accordion>
            ))}
          </div>
        </div>
      </Container>

      {/* closing */}
      {salesOpen && (
        <Container className="pt-vesper-32">
          <div className="grid gap-vesper-8 border-t border-vesper-border-tertiary pt-vesper-16 lg:grid-cols-[1fr_auto] lg:items-end">
            <div className="flex flex-col gap-vesper-2">
              <Typography
                as="h2"
                variant="heading-xl"
                className="section-title"
              >
                See you in Toronto on September 17
              </Typography>
              <Typography
                variant="copy-md"
                className="tabular-nums text-vesper-text-secondary"
              >
                Roundhouse Hall · Regular {money(regular.price)},{" "}
                {regular.total - regular.sold} left · Sales close September 10
              </Typography>
            </div>
            <Button
              as="a"
              size="lg"
              className="self-start lg:self-end"
              {...linkProps("/tickets")}
            >
              Buy ticket
            </Button>
          </div>
        </Container>
      )}
    </>
  );
}
