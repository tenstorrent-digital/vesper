import type { ReactNode } from "react";

import { IconButton } from "@tenstorrent/vesper/icon-button";
import { ModeDark, ModeLight, ModeSystem } from "@tenstorrent/vesper/icons";
import { Menu } from "@tenstorrent/vesper/menu";
import { ThemeSwitcher, useTheme } from "@tenstorrent/vesper/theme-switcher";
import { Typography } from "@tenstorrent/vesper/typography";

import { AppLogo } from "../../shared/app-logo";
import { lastCompareHref } from "../lib/compare";
import {
  Link,
  onLinkClick,
  useLocation,
  withBase,
  withLens,
} from "../lib/router";
import { BenchMark } from "./icons";

const NAV = [
  {
    href: "/",
    label: "Leaderboard",
    match: (p: string) => p === "/" || p.startsWith("/models"),
  },
  {
    href: "/frontier",
    label: "Trade-off",
    match: (p: string) => p.startsWith("/frontier"),
  },
  {
    href: "/compare",
    label: "Compare",
    match: (p: string) => p.startsWith("/compare"),
  },
];

export function Shell({ children }: { children: ReactNode }) {
  const { path, params } = useLocation();
  const task = params.get("task");
  // the selected task and filters travel between pages
  const hrefFor = (href: string) => {
    if (href === "/compare") return lastCompareHref(task);
    return withLens(href, params);
  };

  return (
    <div className="min-h-svh">
      <header className="border-b border-vesper-border-tertiary bg-vesper-background-primary">
        <div className="mx-auto grid max-w-[88rem] grid-cols-[1fr_auto] items-center gap-x-vesper-4 px-vesper-4 sm:px-vesper-8 md:grid-cols-[1fr_auto_1fr]">
          {/* the logo row. Its link opens the leaderboard in place, like the
              app's other links */}
          <div className="flex h-vesper-14 items-center justify-self-start">
            <AppLogo
              name="Bench"
              mark={<BenchMark width={24} height={24} />}
              href={withBase("/")}
              onClick={(event) => onLinkClick(event, "/")}
            />
          </div>
          <nav
            aria-label="Main"
            className="col-span-2 row-start-2 -mx-vesper-3 flex gap-vesper-1 md:col-span-1 md:col-start-2 md:row-start-1 md:mx-0"
          >
            {NAV.map((item) => {
              const active = item.match(path);
              return (
                <Typography
                  key={item.href}
                  as={Link}
                  href={hrefFor(item.href)}
                  variant="label-md"
                  aria-current={active ? "page" : undefined}
                  className={`focus-ring relative inline-flex h-vesper-12 items-center rounded-vesper-1 px-vesper-3 no-underline transition-colors duration-vesper-fast md:h-vesper-14 ${
                    active
                      ? "text-vesper-text-primary after:absolute after:inset-x-vesper-3 after:bottom-0 after:h-[2px] after:bg-vesper-border-strong"
                      : "text-vesper-text-secondary hover:text-vesper-text-primary"
                  }`}
                >
                  {item.label}
                </Typography>
              );
            })}
          </nav>
          <div className="flex items-center justify-self-end">
            <ThemeSwitcher size="lg" className="hidden sm:flex" />
            <PhoneTheme />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[88rem] px-vesper-4 pt-vesper-6 pb-vesper-16 sm:px-vesper-8 sm:pt-vesper-8">
        {children}
      </main>
    </div>
  );
}

/** phones: the theme switcher is a small menu, which leaves room in the header */
function PhoneTheme() {
  const [theme, setTheme] = useTheme();
  const icon =
    theme === "dark" ? (
      <ModeDark />
    ) : theme === "light" ? (
      <ModeLight />
    ) : (
      <ModeSystem />
    );
  const item = (
    value: "system" | "light" | "dark",
    text: string,
    i: ReactNode,
  ) => ({
    text,
    icon: i,
    style: theme === value ? ("selected" as const) : ("default" as const),
    onSelect: () => setTheme(value),
  });
  return (
    <Menu
      as={IconButton}
      variant="ghost"
      size="md"
      icon={icon}
      aria-label="Theme"
      align="end"
      className="sm:hidden"
      width={160}
      items={[
        item("system", "System", <ModeSystem />),
        item("light", "Light", <ModeLight />),
        item("dark", "Dark", <ModeDark />),
      ]}
    />
  );
}
