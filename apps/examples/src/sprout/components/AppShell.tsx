import type { ReactNode } from "react";

import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Ellipses } from "@tenstorrent/vesper/icons";
import { Menu } from "@tenstorrent/vesper/menu";
import { ThemeSwitcher, useTheme } from "@tenstorrent/vesper/theme-switcher";
import { addToast } from "@tenstorrent/vesper/toast";
import { Typography } from "@tenstorrent/vesper/typography";

import { AppLogo } from "../../shared/app-logo";
import { useIsDesktop } from "../lib/hooks";
import { navigate, hrefTo, onLinkClick, type Route } from "../lib/router";
import { resetDemo } from "../lib/store";
import { SproutMark } from "./icons";

function NavItem({
  path,
  current,
  children,
}: {
  path: string;
  current: boolean;
  children: ReactNode;
}) {
  return (
    <Typography
      as="a"
      href={hrefTo(path)}
      onClick={onLinkClick(path)}
      variant="label-md"
      aria-current={current ? "page" : undefined}
      className={`nav-item inline-flex h-vesper-10 items-center rounded-vesper-2 px-vesper-3 ${
        current
          ? "bg-vesper-tint-neutral-200 text-vesper-text-primary"
          : "text-vesper-text-secondary"
      }`}
    >
      {children}
    </Typography>
  );
}

/** The ⋯ menu has the theme (on phones, where the switcher doesn't fit) and a reset for the demo data. */
function AppMenu() {
  const [theme, setTheme] = useTheme();
  const isDesktop = useIsDesktop();
  const themeItem = (value: "system" | "light" | "dark", text: string) => ({
    text,
    style: theme === value ? ("selected" as const) : ("default" as const),
    onSelect: () => setTheme(value),
  });
  return (
    <Menu
      as={IconButton}
      variant="ghost"
      size="md"
      icon={<Ellipses width={20} height={20} />}
      aria-label="More"
      align="end"
      width={220}
      items={[
        ...(isDesktop
          ? []
          : [
              themeItem("system", "Match system theme"),
              themeItem("light", "Light theme"),
              themeItem("dark", "Dark theme"),
            ]),
        {
          text: "Reset demo data",
          onSelect: () => {
            resetDemo();
            navigate("/");
            addToast({ content: "Demo data reset for today", timeout: 4000 });
          },
        },
      ]}
    />
  );
}

export function AppShell({
  route,
  children,
}: {
  route: Route;
  children: ReactNode;
}) {
  const onPlants = route.name === "plants" || route.name === "plant";
  return (
    <div className="flex min-h-svh flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-vesper-4 focus:top-vesper-2 focus:z-20 focus:rounded-vesper-1 focus:bg-vesper-background-primary focus:p-vesper-2"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-10 border-b border-vesper-border-tertiary bg-vesper-background-primary px-vesper-4 lg:px-vesper-8">
        <div className="mx-auto grid h-vesper-14 max-w-[72rem] grid-cols-[auto_1fr_auto] items-center gap-vesper-3 lg:grid-cols-[1fr_auto_1fr]">
          <AppLogo
            name="Sprout"
            mark={<SproutMark size={24} />}
            href={hrefTo("/")}
            onClick={onLinkClick("/")}
            className="rounded-vesper-1 focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
          />
          <nav
            aria-label="Main"
            className="flex items-center gap-vesper-1 justify-self-end sm:justify-self-start lg:justify-self-center"
          >
            <NavItem path="/" current={route.name === "today"}>
              Today
            </NavItem>
            <NavItem path="/plants" current={onPlants}>
              Plants
            </NavItem>
          </nav>
          <div className="flex items-center justify-end gap-vesper-2">
            <ThemeSwitcher size="lg" className="hidden lg:flex" />
            <AppMenu />
          </div>
        </div>
      </header>
      <main
        id="main"
        className="flex-1 px-vesper-4 pb-vesper-16 pt-vesper-6 lg:px-vesper-8 lg:pt-vesper-10"
      >
        <div className="mx-auto max-w-[72rem]">{children}</div>
      </main>
    </div>
  );
}
