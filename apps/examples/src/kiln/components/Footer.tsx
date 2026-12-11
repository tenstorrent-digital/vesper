import { IconButton } from "@tenstorrent/vesper/icon-button";
import { SocialDiscord, SocialGitHub } from "@tenstorrent/vesper/icons";
import { ThemeSwitcher } from "@tenstorrent/vesper/theme-switcher";
import { Typography } from "@tenstorrent/vesper/typography";

import { LINKS, VERSION } from "../links";
import { Container } from "./Layout";
import { KilnLogo } from "./Logo";
import { NavLink } from "./NavLink";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Trace viewer", href: "#product" },
      { label: "How it works", href: "#how-it-works" },
      { label: "kiln diff for CI", href: "#ci" },
      { label: "Compatibility", href: "#compatibility" },
    ],
  },
  {
    title: "Docs",
    links: [
      { label: "Quickstart", href: LINKS.quickstart },
      { label: "CLI reference", href: `${LINKS.docs}/cli` },
      { label: "Insight rules", href: `${LINKS.docs}/insights` },
      { label: "Trace format", href: `${LINKS.docs}/trace-format` },
    ],
  },
  {
    title: "Project",
    links: [
      { label: "GitHub", href: LINKS.github },
      { label: "Releases", href: LINKS.changelog },
      { label: "Discord", href: LINKS.discord },
      { label: "License", href: LINKS.license },
    ],
  },
];

export function Footer() {
  return (
    <footer className="bg-vesper-background-secondary">
      <Container className="grid gap-vesper-12 py-vesper-16 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div className="flex flex-col items-start gap-vesper-4">
          <KilnLogo />
          <Typography
            variant="copy-sm"
            className="max-w-xs text-vesper-text-secondary"
          >
            An open-source profiler for ML workloads on AI accelerators.
          </Typography>
          <div className="flex items-center gap-vesper-1">
            <IconButton
              as="a"
              href={LINKS.github}
              variant="ghost"
              size="sm"
              icon={<SocialGitHub aria-hidden="true" />}
              aria-label="GitHub"
            />
            <IconButton
              as="a"
              href={LINKS.discord}
              variant="ghost"
              size="sm"
              icon={<SocialDiscord aria-hidden="true" />}
              aria-label="Discord"
            />
          </div>
        </div>

        <nav
          aria-label="Footer"
          className="grid grid-cols-2 gap-vesper-8 sm:grid-cols-3"
        >
          {COLUMNS.map((column) => (
            <div key={column.title} className="flex flex-col gap-vesper-4">
              <Typography
                as="h2"
                variant="label-md"
                className="text-vesper-text-tertiary"
              >
                {column.title}
              </Typography>
              <ul className="flex flex-col gap-vesper-1">
                {column.links.map((link) => (
                  <li key={link.label}>
                    <NavLink href={link.href}>{link.label}</NavLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </Container>

      <Container>
        <div className="flex flex-wrap items-center justify-between gap-vesper-4 border-t border-vesper-border-tertiary py-vesper-6">
          <Typography
            variant="copy-xxs-mono"
            className="text-vesper-text-tertiary"
          >
            <span translate="no">kiln {VERSION}</span> · Apache-2.0 · Kiln is a
            fictional project
          </Typography>
          {/* ThemeSwitcher renders a div, and role="group" names its three buttons as one control */}
          {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role */}
          <ThemeSwitcher size="sm" role="group" aria-label="Color theme" />
        </div>
      </Container>
    </footer>
  );
}
