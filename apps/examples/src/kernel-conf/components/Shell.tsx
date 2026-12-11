import { Button } from "@tenstorrent/vesper/button";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Menu as MenuIcon } from "@tenstorrent/vesper/icons";
import { Menu } from "@tenstorrent/vesper/menu";
import { ThemeSwitcher } from "@tenstorrent/vesper/theme-switcher";
import { Typography } from "@tenstorrent/vesper/typography";

import { AppLogo } from "../../shared/app-logo";
import { formatTime } from "../data/schedule";
import { SALES_CLOSE, eventDayAt, torontoParts, useNow } from "../lib/clock";
import { linkProps, navigate, useLocation } from "../lib/router";
import { Container } from "./ui";

export const NAV = [
  { href: "/schedule", label: "Schedule" },
  { href: "/speakers", label: "Speakers" },
  { href: "/tickets", label: "Tickets" },
  { href: "/venue", label: "Venue and travel" },
  { href: "/cfp", label: "Call for proposals" },
] as const;

/**
 * The mark is a 3 × 3 grid of cores with the diagonal lit, like a tiled kernel.
 * `inset` leaves room around the drawing, like the margin in Vesper's icons.
 */
export function Logo({
  size = 20,
  inset = 0,
}: {
  size?: number;
  inset?: number;
}) {
  const box = 20 + inset * 2;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`${-inset} ${-inset} ${box} ${box}`}
      aria-hidden="true"
    >
      {[0, 1, 2].flatMap((row) =>
        [0, 1, 2].map((col) => (
          <rect
            key={`${row}-${col}`}
            x={col * 7}
            y={row * 7}
            width="6"
            height="6"
            rx="1"
            style={{
              fill: "currentColor",
              opacity: row === col ? 1 : row + col === 2 ? 0.45 : 0.2,
            }}
          />
        )),
      )}
    </svg>
  );
}

/** The header has one action, to buy a ticket or, at the event, to see what's on now. */
function HeaderAction() {
  const time = useNow(30_000);
  const day = eventDayAt(time);
  const { minutes } = torontoParts(time);
  if (day !== null && minutes >= 8 * 60 && minutes <= 18 * 60 + 30) {
    // same slot, size and variant as "Buy ticket", so the header doesn't shift
    return (
      <Button
        as="a"
        size="sm"
        variant="tertiary"
        className="tabular-nums max-sm:min-h-vesper-10"
        iconLeft={
          <span
            className="flex size-4 items-center justify-center"
            aria-hidden="true"
          >
            <span className="block size-[7px] rounded-full bg-vesper-icon-accent motion-safe:animate-pulse" />
          </span>
        }
        {...linkProps(`/schedule?day=${day}`)}
      >
        <span className="mr-vesper-2 max-sm:hidden">On now</span>
        {formatTime(minutes)}
      </Button>
    );
  }
  if (time >= SALES_CLOSE) return null;
  return (
    <Button
      as="a"
      size="sm"
      variant="tertiary"
      className="max-sm:hidden"
      {...linkProps("/tickets")}
    >
      Buy ticket
    </Button>
  );
}

export function Header() {
  const { path } = useLocation();
  return (
    <header className="sticky top-0 z-10 border-b border-vesper-border-tertiary bg-vesper-background-primary/95 backdrop-blur-vesper">
      <Container className="flex h-vesper-14 items-center justify-between gap-vesper-6">
        {/* the 20px mark on the 24px icon grid, 2px in from each edge */}
        <AppLogo
          name="Kernel Conf"
          mark={<Logo size={24} inset={2} />}
          {...linkProps("/")}
        />
        <nav
          aria-label="Main"
          className="hidden items-center gap-vesper-6 lg:flex"
        >
          {NAV.map((item) => (
            <Typography
              key={item.href}
              as="a"
              variant="label-md"
              className="nav-link"
              aria-current={path === item.href ? "page" : undefined}
              {...linkProps(item.href)}
            >
              {item.label}
            </Typography>
          ))}
        </nav>
        <div className="flex items-center gap-vesper-2">
          <HeaderAction />
          <Menu
            as={IconButton}
            variant="ghost"
            size="md"
            className="lg:hidden"
            aria-label="Open menu"
            icon={<MenuIcon width={20} height={20} />}
            align="end"
            width={220}
            items={[
              { text: "Home", onSelect: () => navigate("/") },
              ...NAV.map((item) => ({
                text: item.label,
                onSelect: () => navigate(item.href),
              })),
              { text: "Code of conduct", onSelect: () => navigate("/conduct") },
            ]}
          />
        </div>
      </Container>
    </header>
  );
}

const FOOTER = [
  {
    title: "Conference",
    links: [
      { href: "/schedule", label: "Schedule" },
      { href: "/speakers", label: "Speakers" },
      { href: "/tickets", label: "Tickets" },
      { href: "/cfp", label: "Call for proposals" },
    ],
  },
  {
    title: "Attending",
    links: [
      { href: "/venue", label: "Venue and travel" },
      { href: "/venue#hotels", label: "Hotels" },
      { href: "/venue#accessibility", label: "Accessibility" },
      { href: "/conduct", label: "Code of conduct" },
    ],
  },
  {
    title: "Contact",
    links: [
      { href: "mailto:hello@kernelconf.dev", label: "hello@kernelconf.dev" },
      { href: "mailto:sponsors@kernelconf.dev", label: "Sponsor Kernel Conf" },
      {
        href: "mailto:conduct@kernelconf.dev",
        label: "Report a conduct issue",
      },
    ],
  },
];

export function Footer() {
  return (
    <footer className="mt-vesper-24 border-t border-vesper-border-tertiary bg-vesper-background-secondary">
      <Container className="flex flex-col gap-vesper-12 py-vesper-12 md:py-vesper-16">
        <div className="grid grid-cols-2 gap-vesper-8 md:grid-cols-[2fr_1fr_1fr_1fr]">
          <div className="col-span-2 flex flex-col gap-vesper-3 md:col-span-1">
            <span className="flex items-center gap-vesper-2">
              <Logo />
              <Typography as="span" variant="label-lg-bold">
                Kernel Conf
              </Typography>
            </span>
            <Typography
              variant="copy-sm"
              className="max-w-[32ch] text-vesper-text-secondary"
            >
              September 17–18, 2026 at Roundhouse Hall, Toronto. Run by
              volunteers from the open-source compiler community.
            </Typography>
          </div>
          {FOOTER.map((column) => (
            <nav
              key={column.title}
              aria-label={column.title}
              className="flex flex-col gap-vesper-1"
            >
              <Typography
                as="h2"
                variant="label-sm-bold"
                className="mb-vesper-1"
              >
                {column.title}
              </Typography>
              {column.links.map((link) => (
                <Typography
                  key={link.href}
                  as="a"
                  variant="label-md"
                  className="nav-link"
                  {...linkProps(link.href)}
                >
                  {link.label}
                </Typography>
              ))}
            </nav>
          ))}
        </div>
        <div className="flex items-center justify-between gap-vesper-4 border-t border-vesper-border-tertiary pt-vesper-6">
          <Typography variant="copy-xs" className="text-vesper-text-tertiary">
            Kernel Conf is a fictional conference. Prices in Canadian dollars.
          </Typography>
          <ThemeSwitcher size="lg" />
        </div>
      </Container>
    </footer>
  );
}
