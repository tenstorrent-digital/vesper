import { useRef } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Menu as MenuIcon, SocialGitHub } from "@tenstorrent/vesper/icons";
import { Menu } from "@tenstorrent/vesper/menu";

import { AppLogo } from "../../shared/app-logo";
import { examplePath } from "../../shared/paths";
import { LINKS } from "../links";
import { Container } from "./Layout";
import { KilnMark } from "./Logo";
import { NavLink } from "./NavLink";

const NAV = [
  { href: "#product", label: "Product" },
  { href: "#how-it-works", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#ci", label: "CI" },
  { href: "#faq", label: "FAQ" },
  { href: LINKS.docs, label: "Docs" },
];

const go = (href: string) => () => {
  window.location.href = href;
};

export function Header() {
  const headerRef = useRef<HTMLElement>(null);

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-10 border-b border-vesper-border-tertiary bg-vesper-background-primary/85 backdrop-blur-vesper"
    >
      <Container className="flex h-vesper-14 items-center justify-between gap-vesper-6">
        <AppLogo
          name="kiln"
          mark={<KilnMark width={24} height={24} />}
          href={examplePath("kiln")}
        />

        <nav aria-label="Sections" className="hidden lg:block">
          <ul className="flex items-center gap-vesper-8">
            {NAV.map((item) => (
              <li key={item.href}>
                <NavLink href={item.href}>{item.label}</NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="flex items-center gap-vesper-2">
          <IconButton
            as="a"
            href={LINKS.github}
            variant="ghost"
            size="sm"
            icon={<SocialGitHub aria-hidden="true" />}
            aria-label="Kiln on GitHub"
            className="hidden sm:inline-flex"
          />
          <Button as="a" href="#install" size="sm" variant="tertiary">
            Install
          </Button>
          <Menu
            as={IconButton}
            variant="ghost"
            size="sm"
            icon={<MenuIcon aria-hidden="true" />}
            aria-label="Menu"
            className="lg:hidden"
            align="end"
            width={220}
            // portal into the sticky header so the popup stacks above it
            container={headerRef}
            items={[
              ...NAV.map((item) => ({
                text: item.label,
                onSelect: go(item.href),
              })),
              { text: "GitHub", onSelect: go(LINKS.github) },
            ]}
          />
        </div>
      </Container>
    </header>
  );
}
