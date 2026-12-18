import type { CSSProperties } from "react";

import { Code } from "@tenstorrent/vesper/code";
import { ArrowUpRight } from "@tenstorrent/vesper/icons";
import { Typography } from "@tenstorrent/vesper/typography";

import { Container, PageHeader } from "../components/ui";
import { type Session, SESSIONS, formatTime, isTalk } from "../data/schedule";
import { eventDayAt, torontoParts, useNow } from "../lib/clock";

const ROUTES = [
  {
    from: "Pearson airport (YYZ)",
    how: "UP Express to Union Station every 15 minutes, then a 10-minute walk along the SkyWalk.",
    time: "35 min",
    cost: "$12.35",
  },
  {
    from: "Billy Bishop airport (YTZ)",
    how: "Walk through the pedestrian tunnel and along Bremner Blvd, or take a taxi.",
    time: "20 min",
    cost: "Free",
  },
  {
    from: "Union Station (VIA, GO, TTC)",
    how: "Follow signs for the SkyWalk to Rogers Centre and exit at Bremner Blvd.",
    time: "8 min",
    cost: "Free",
  },
  {
    from: "Driving",
    how: "There's no parking at the venue. The Green P lot at 40 Bremner Blvd is closest.",
    time: "—",
    cost: "$25/day",
  },
];

const HOTELS = [
  {
    name: "Harbour Line Hotel",
    walk: "4 min walk",
    rate: 239,
    note: "Closest; sells out first",
  },
  {
    name: "The Spadina",
    walk: "11 min walk",
    rate: 205,
    note: "Quiet rooms on high floors",
  },
  {
    name: "Front Street Inn",
    walk: "14 min walk",
    rate: 169,
    note: "Shared rooms for students",
  },
];

const ACCESS = [
  [
    "Step-free",
    "Every room, the stage in Hall A and all washrooms are step-free. Room B has an elevator next to registration.",
  ],
  [
    "Captions",
    "Live captions on the screen beside the stage in Hall A, and in the recordings.",
  ],
  [
    "Quiet room",
    "A room with low light and no talking, open both days from 08:00.",
  ],
  [
    "Food",
    "Every meal has vegetarian, vegan, halal and gluten-free options. Tell us about allergies when you buy.",
  ],
  [
    "Washrooms",
    "All-gender washrooms on both floors, plus gendered ones by Hall A.",
  ],
] as const;

const nextIn = (
  room: "hall-a" | "room-b",
  day: 1 | 2 | null,
  minutes: number,
) =>
  day === null
    ? undefined
    : SESSIONS.find(
        (s) =>
          s.day === day && s.room === room && isTalk(s) && s.start > minutes,
      );

const onNow = (
  room: "hall-a" | "room-b",
  day: 1 | 2 | null,
  minutes: number,
) =>
  day === null
    ? undefined
    : SESSIONS.find(
        (s) =>
          s.day === day &&
          s.room === room &&
          isTalk(s) &&
          s.start <= minutes &&
          minutes < s.end,
      );

export function Venue() {
  const time = useNow(30_000);
  const day = eventDayAt(time);
  const { minutes } = torontoParts(time);
  return (
    <Container>
      <PageHeader
        title="Venue and travel"
        facts="Roundhouse Hall · 255 Bremner Blvd, Toronto · doors open at 08:00 both days"
      />

      <div className="grid gap-vesper-10 lg:grid-cols-[7fr_5fr] lg:gap-vesper-16">
        <div className="self-start">
          <div className="max-md:hidden">
            <FloorPlan
              hallA={onNow("hall-a", day, minutes)}
              roomB={onNow("room-b", day, minutes)}
              roomBNext={nextIn("room-b", day, minutes)}
            />
          </div>
          <div className="md:hidden">
            <FloorPlan
              layout="tall"
              hallA={onNow("hall-a", day, minutes)}
              roomB={onNow("room-b", day, minutes)}
              roomBNext={nextIn("room-b", day, minutes)}
            />
          </div>
        </div>
        <div className="flex flex-col gap-vesper-6">
          <Typography
            variant="copy-lg"
            className="leading-vesper-normal text-vesper-text-secondary"
          >
            Roundhouse Hall is a restored 1929 railway roundhouse beside Union
            Station. The locomotive turntable in the middle is where lunch,
            coffee and the Thursday reception happen.
          </Typography>
          <dl className="grid grid-cols-[max-content_1fr] gap-x-vesper-6 gap-y-vesper-3">
            {[
              ["Address", "255 Bremner Blvd, Toronto, ON M5V 3M9"],
              [
                "Check-in",
                "Registration desk at the main entrance, from 08:00",
              ],
              ["Coat check", "Free, next to registration"],
              ["Wi-Fi", "Roundhouse-Guest, no password"],
            ].map(([term, value]) => (
              <div key={term} className="contents">
                <Typography
                  as="dt"
                  variant="copy-sm"
                  className="text-vesper-text-tertiary"
                >
                  {term}
                </Typography>
                <Typography as="dd" variant="copy-sm">
                  {value}
                </Typography>
              </div>
            ))}
          </dl>
          <Typography
            as="a"
            variant="label-md"
            href="https://www.openstreetmap.org/search?query=255%20Bremner%20Blvd%20Toronto"
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-vesper-10 items-center gap-vesper-1 self-start rounded-vesper-half text-vesper-text-link-default hover:text-vesper-text-link-hover focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
          >
            Open in maps
            <ArrowUpRight width={16} height={16} />
          </Typography>
        </div>
      </div>

      <section aria-labelledby="travel" className="mt-vesper-24">
        <Typography as="h2" id="travel" variant="heading-md">
          Getting there
        </Typography>
        <ul className="mt-vesper-8 flex flex-col border-t border-vesper-border-tertiary">
          {ROUTES.map((route) => (
            <li
              key={route.from}
              className="grid gap-x-vesper-6 gap-y-vesper-1 border-b border-vesper-border-tertiary py-vesper-4 md:grid-cols-[16rem_1fr_5rem_5rem]"
            >
              <Typography as="h3" variant="copy-md-bold">
                {route.from}
              </Typography>
              <Typography
                as="span"
                variant="copy-sm"
                className="tabular-nums text-vesper-text-tertiary md:hidden"
              >
                {route.time === "—"
                  ? route.cost
                  : `${route.time} · ${route.cost}`}
              </Typography>
              <Typography
                variant="copy-md"
                className="text-vesper-text-secondary"
              >
                {route.how}
              </Typography>
              <Typography
                as="span"
                variant="copy-md"
                className="text-right tabular-nums max-md:hidden"
              >
                {route.time}
              </Typography>
              <Typography
                as="span"
                variant="copy-md"
                className="text-right tabular-nums text-vesper-text-secondary max-md:hidden"
              >
                {route.cost}
              </Typography>
            </li>
          ))}
        </ul>
      </section>

      <section
        id="hotels"
        aria-labelledby="hotels-heading"
        className="mt-vesper-24 scroll-mt-vesper-24"
      >
        <div className="flex flex-col gap-vesper-2">
          <Typography as="h2" id="hotels-heading" variant="heading-md">
            Hotels
          </Typography>
          <Typography
            variant="copy-md"
            className="max-w-[60ch] text-vesper-text-secondary"
          >
            Three hotels hold rooms for attendees until August 17. Book with the
            code <Code translate="no">KERNEL26</Code> for the rate below, per
            night before tax.
          </Typography>
        </div>
        <ul className="mt-vesper-8 flex flex-col border-t border-vesper-border-tertiary">
          {HOTELS.map((hotel) => (
            <li
              key={hotel.name}
              className="grid grid-cols-[1fr_auto] gap-x-vesper-6 gap-y-vesper-1 border-b border-vesper-border-tertiary py-vesper-4 md:grid-cols-[16rem_1fr_8rem_8rem]"
            >
              <Typography as="h3" variant="copy-md-bold">
                {hotel.name}
              </Typography>
              <Typography
                as="span"
                variant="copy-md"
                className="text-right tabular-nums md:order-3"
              >
                ${hotel.rate}
                <span className="text-vesper-text-tertiary"> /night</span>
              </Typography>
              <Typography
                variant="copy-md"
                className="col-span-2 text-vesper-text-secondary md:order-2 md:col-span-1"
              >
                {hotel.note}
              </Typography>
              <Typography
                as="span"
                variant="copy-md"
                className="text-vesper-text-secondary max-md:col-span-2 md:order-4 md:text-right"
              >
                {hotel.walk}
              </Typography>
            </li>
          ))}
        </ul>
      </section>

      <section
        id="accessibility"
        aria-labelledby="access-heading"
        className="mt-vesper-24 scroll-mt-vesper-24"
      >
        <Typography as="h2" id="access-heading" variant="heading-md">
          Accessibility
        </Typography>
        <dl className="mt-vesper-8 flex flex-col border-t border-vesper-border-tertiary">
          {ACCESS.map(([term, value]) => (
            <div
              key={term}
              className="grid gap-x-vesper-6 gap-y-vesper-1 border-b border-vesper-border-tertiary py-vesper-4 md:grid-cols-[16rem_1fr]"
            >
              <Typography as="dt" variant="copy-md-bold">
                {term}
              </Typography>
              <Typography
                as="dd"
                variant="copy-md"
                className="max-w-[70ch] text-vesper-text-secondary"
              >
                {value}
              </Typography>
            </div>
          ))}
        </dl>
        <Typography
          variant="copy-md"
          className="mt-vesper-6 max-w-[60ch] text-vesper-text-secondary"
        >
          Need something else? Email{" "}
          <a className="prose-link" href="mailto:access@kernelconf.dev">
            access@kernelconf.dev
          </a>{" "}
          and we'll sort it out before you arrive.
        </Typography>
      </section>
    </Container>
  );
}

const fill = (token: string): CSSProperties => ({
  fill: `var(--vesper-color-${token})`,
});
const stroke: CSSProperties = {
  stroke: "var(--vesper-color-border-secondary)",
  strokeWidth: 1,
};
type Box = { x: number; y: number; w: number; h: number };

/** a title cut to `max` characters, with an ellipsis */
const clip = (title: string, max: number) =>
  title.length > max ? `${title.slice(0, max - 1)}…` : title;

const LAYOUTS = {
  wide: {
    view: [600, 360],
    wall: { x: 8, y: 8, w: 584, h: 296 },
    hallA: { x: 24, y: 24, w: 300, h: 180 },
    turntable: { cx: 466, cy: 114, r: 90 },
    quiet: { x: 24, y: 220, w: 126, h: 68 },
    registration: { x: 166, y: 220, w: 170, h: 68 },
    roomB: { x: 352, y: 220, w: 130, h: 68 },
    wc: { x: 498, y: 220, w: 78, h: 68 },
    entrance: 251,
    title: 14,
    meta: 11,
  },
  tall: {
    view: [360, 560],
    wall: { x: 4, y: 4, w: 352, h: 500 },
    hallA: { x: 16, y: 16, w: 328, h: 150 },
    turntable: { cx: 180, cy: 252, r: 72 },
    wc: { x: 16, y: 340, w: 160, h: 70 },
    roomB: { x: 184, y: 340, w: 160, h: 70 },
    quiet: { x: 16, y: 420, w: 160, h: 70 },
    registration: { x: 184, y: 420, w: 160, h: 70 },
    entrance: 264,
    title: 17,
    meta: 14,
  },
} as const;

/** The ground floor, drawn: where the rooms are when you walk in, and what's on in them. */
function FloorPlan({
  hallA,
  roomB,
  roomBNext,
  layout = "wide",
}: {
  hallA?: Session;
  roomB?: Session;
  roomBNext?: Session;
  layout?: keyof typeof LAYOUTS;
}) {
  const L = LAYOUTS[layout];
  const [vw, vh] = L.view;
  const t = (variant: "title" | "meta"): CSSProperties => ({
    fontFamily: "var(--vesper-font-sans)",
    fontSize: variant === "title" ? L.title : L.meta,
    fontWeight: variant === "title" ? 500 : 400,
    fill: `var(--vesper-color-text-${variant === "title" ? "primary" : "secondary"})`,
  });
  const room = (
    box: Box,
    name: string,
    meta: string,
    opts: { live?: Session; dashed?: boolean; strong?: boolean } = {},
  ) => (
    <g data-track={opts.live?.track}>
      <rect
        x={box.x}
        y={box.y}
        width={box.w}
        height={box.h}
        rx="6"
        style={{
          fill: opts.live
            ? "var(--track-fill)"
            : `var(--vesper-color-tint-neutral-${opts.strong ? 200 : 100})`,
          ...stroke,
          strokeDasharray: opts.dashed ? "4 3" : undefined,
        }}
      />
      <text
        x={box.x + 12}
        y={box.y + box.h - 12 - L.meta * 1.4}
        style={t("title")}
      >
        {name}
      </text>
      {opts.live && (
        <circle
          cx={box.x + 16}
          cy={box.y + box.h - 12 - L.meta * 0.35}
          r={L.meta * 0.3}
          style={{ fill: "var(--track)" }}
        />
      )}
      <text
        x={box.x + (opts.live ? 24 : 12)}
        y={box.y + box.h - 12}
        style={t("meta")}
      >
        {meta}
      </text>
    </g>
  );
  const { cx, cy, r } = L.turntable;

  return (
    <svg
      viewBox={`0 0 ${vw} ${vh}`}
      className="block h-auto w-full"
      // an inline drawing named as one image (an <img> couldn't show what's on now)
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="img"
      aria-label={`Floor plan: Hall A, the turntable with food and coffee, registration at the main entrance on Bremner Blvd, and an elevator from registration up to Room B.${hallA ? ` Now in Hall A: ${hallA.title}.` : ""}${roomB ? ` Now in Room B: ${roomB.title}.` : ""}`}
    >
      <rect
        x={L.wall.x}
        y={L.wall.y}
        width={L.wall.w}
        height={L.wall.h}
        rx="10"
        style={{ ...fill("background-secondary"), ...stroke }}
      />

      {room(
        L.hallA,
        "Hall A",
        hallA
          ? `Now: ${clip(hallA.title, layout === "wide" ? 40 : 34)}`
          : "600 seats · keynotes and talks",
        { live: hallA, strong: true },
      )}
      <rect
        x={L.hallA.x + 20}
        y={L.hallA.y + 16}
        width={L.hallA.w - 40}
        height="10"
        rx="2"
        style={fill("tint-neutral-400")}
      />
      <text x={L.hallA.x + 20} y={L.hallA.y + 44} style={t("meta")}>
        Stage
      </text>

      <circle
        cx={cx}
        cy={cy}
        r={r}
        style={{ ...fill("tint-neutral-100"), ...stroke }}
      />
      <circle
        cx={cx}
        cy={cy}
        r={r * 0.69}
        style={{ fill: "none", ...stroke, strokeDasharray: "3 4" }}
      />
      <rect
        x={cx - r * 0.95}
        y={cy - 3}
        width={r * 1.9}
        height="6"
        rx="1"
        style={fill("tint-neutral-300")}
      />
      <text x={cx} y={cy - 22} textAnchor="middle" style={t("title")}>
        Turntable
      </text>
      <text x={cx} y={cy + 34} textAnchor="middle" style={t("meta")}>
        Food, coffee, reception
      </text>

      {room(L.quiet, "Quiet room", "Open from 08:00")}
      {room(
        L.registration,
        "Registration",
        layout === "wide" ? "Badges · coat check" : "Badges · elevator ↑",
      )}
      {room(L.wc, "WC", "All-gender")}
      {room(
        L.roomB,
        "Room B",
        roomB
          ? `Now: ${roomB.short}`
          : hallA && roomBNext
            ? `Next ${formatTime(roomBNext.start)} · ${roomBNext.short}`
            : "Upper floor · 120 seats",
        { live: roomB, dashed: true, strong: true },
      )}

      {/* the elevator up to Room B, labeled in words (the phone plan says it in the meta line) */}
      {layout === "wide" && (
        <g
          transform={`translate(${L.registration.x + L.registration.w - L.meta * 5.6 - 8} ${L.registration.y + 8})`}
        >
          <rect
            width={L.meta * 5.6}
            height={L.meta * 1.6}
            rx="3"
            style={{
              fill: "var(--vesper-color-background-primary)",
              ...stroke,
            }}
          />
          <text
            x={L.meta * 2.8}
            y={L.meta * 1.15}
            textAnchor="middle"
            style={{ ...t("meta"), fontSize: L.meta * 0.85 }}
          >
            Elevator ↑
          </text>
        </g>
      )}

      {/* entrance */}
      <rect
        x={L.entrance - 24}
        y={L.wall.y + L.wall.h - 4}
        width="48"
        height="8"
        style={fill("background-secondary")}
      />
      <path
        d={`M${L.entrance} ${vh - 10} L${L.entrance} ${L.wall.y + L.wall.h + 8} M${L.entrance - 8} ${L.wall.y + L.wall.h + 16} L${L.entrance} ${L.wall.y + L.wall.h + 6} L${L.entrance + 8} ${L.wall.y + L.wall.h + 16}`}
        style={{
          fill: "none",
          stroke: "var(--vesper-color-text-primary)",
          strokeWidth: 1.5,
        }}
      />
      <text
        x={layout === "wide" ? L.entrance + 16 : L.entrance - 16}
        y={vh - 14}
        textAnchor={layout === "wide" ? "start" : "end"}
        style={t("meta")}
      >
        Entrance from Bremner Blvd
      </text>
    </svg>
  );
}
