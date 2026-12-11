import type { ReactNode } from "react";

import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Ellipses } from "@tenstorrent/vesper/icons";
import { Menu } from "@tenstorrent/vesper/menu";
import { ThemeSwitcher, useTheme } from "@tenstorrent/vesper/theme-switcher";
import { addToast } from "@tenstorrent/vesper/toast";
import { Typography } from "@tenstorrent/vesper/typography";

import { AppLogo, LogoRow } from "../../shared/app-logo";
import { examplePath } from "../../shared/paths";
import { href, navigate, type Route } from "../router";
import { actions, useShelf } from "../store";
import {
  BrandMark,
  OpenBookIcon,
  QuoteIcon,
  ShelfIcon,
  YearIcon,
} from "./icons";

type NavKey = "reading" | "library" | "notes" | "year";

function activeKey(route: Route): NavKey {
  if (route.name === "book") return "library";
  return route.name;
}

export function Shell({
  route,
  children,
}: {
  route: Route;
  children: ReactNode;
}) {
  const state = useShelf();
  const reading = state.books.filter((b) => b.status === "reading").length;
  const active = activeKey(route);
  const items: {
    key: NavKey;
    label: string;
    href: string;
    icon: ReactNode;
    count?: number;
  }[] = [
    {
      key: "reading",
      label: "Reading",
      href: href.reading(),
      icon: <OpenBookIcon width={20} height={20} />,
      count: reading,
    },
    {
      key: "library",
      label: "Library",
      href: href.library(),
      icon: <ShelfIcon width={20} height={20} />,
      count: state.books.length,
    },
    {
      key: "notes",
      label: "Notes",
      href: href.notes(),
      icon: <QuoteIcon width={20} height={20} />,
      count: state.notes.length,
    },
    {
      key: "year",
      label: "Year",
      href: href.year(),
      icon: <YearIcon width={20} height={20} />,
    },
  ];

  const [theme, setTheme] = useTheme();
  const themeMenu = (["system", "light", "dark"] as const).map((t) => ({
    text:
      t === "system"
        ? "Match system theme"
        : t === "light"
          ? "Light theme"
          : "Dark theme",
    style: theme === t ? ("selected" as const) : undefined,
    onSelect: () => setTheme(t),
  }));

  const dataMenu = [
    {
      text: "Restore sample library",
      onSelect: () => {
        actions.reset("sample");
        navigate(href.reading());
        addToast({
          content: "Sample library restored",
          variant: "success",
          timeout: 4000,
        });
      },
    },
    {
      text: "Start with an empty library",
      onSelect: () => {
        actions.reset("empty");
        navigate(href.reading());
      },
    },
  ];

  return (
    <div className="grid min-h-svh grid-cols-1 lg:grid-cols-[15rem_1fr]">
      <aside className="sticky top-0 hidden h-svh flex-col border-r border-vesper-border-tertiary bg-vesper-background-secondary lg:flex">
        <LogoRow>
          <AppLogo
            name="Shelf"
            mark={<BrandMark width={24} height={24} />}
            href={examplePath("shelf")}
          />
        </LogoRow>
        <div className="flex min-h-0 flex-1 flex-col gap-vesper-1 p-vesper-3">
          <nav aria-label="Main" className="flex flex-col gap-vesper-1">
            {items.map((item) => {
              const isActive = item.key === active;
              return (
                <a
                  key={item.key}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`focus-ring row-hover flex min-h-vesper-10 items-center gap-vesper-3 rounded-vesper-2 px-vesper-3 ${
                    isActive
                      ? "bg-vesper-tint-neutral-200 text-vesper-text-primary"
                      : "text-vesper-text-secondary"
                  }`}
                >
                  <span
                    className={
                      isActive
                        ? "text-vesper-icon-primary"
                        : "text-vesper-icon-tertiary"
                    }
                  >
                    {item.icon}
                  </span>
                  <Typography as="span" variant="label-md" className="flex-1">
                    {item.label}
                  </Typography>
                  {item.count !== undefined && (
                    <Typography
                      as="span"
                      variant="label-sm"
                      className="tabular-nums text-vesper-text-tertiary"
                    >
                      {item.count}
                    </Typography>
                  )}
                </a>
              );
            })}
          </nav>
          <div className="mt-auto flex items-center justify-between gap-vesper-2 px-vesper-1">
            <ThemeSwitcher size="sm" />
            <Menu
              as={IconButton}
              variant="ghost"
              size="sm"
              icon={<Ellipses width={16} height={16} />}
              aria-label="Library data"
              side="top"
              align="end"
              width={240}
              items={dataMenu}
            />
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        {/* phone header */}
        <header className="flex items-center justify-between gap-vesper-2 pr-vesper-4 lg:hidden">
          <LogoRow>
            <AppLogo
              name="Shelf"
              mark={<BrandMark width={24} height={24} />}
              href={examplePath("shelf")}
            />
          </LogoRow>
          <Menu
            as={IconButton}
            variant="ghost"
            size="md"
            icon={<Ellipses width={20} height={20} />}
            aria-label="Theme and library data"
            className={route.name === "book" ? "hidden" : undefined}
            align="end"
            width={240}
            items={[...themeMenu, ...dataMenu]}
          />
        </header>

        <main className="px-vesper-4 pt-vesper-4 pb-[calc(var(--tabbar-height)+var(--vesper-spacing-24))] lg:px-vesper-10 lg:py-vesper-10">
          <div className="mx-auto max-w-[72rem]">{children}</div>
        </main>
      </div>

      {/* phone tab bar */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-vesper-border-tertiary bg-vesper-background-primary pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {items.map((item) => {
          const isActive = item.key === active;
          return (
            <a
              key={item.key}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={`focus-ring flex h-[3.75rem] flex-col items-center justify-center gap-vesper-1 ${
                isActive
                  ? "text-vesper-text-primary"
                  : "text-vesper-text-tertiary"
              }`}
            >
              {item.icon}
              <Typography
                as="span"
                variant="label-xs"
                className={isActive ? "font-medium" : undefined}
              >
                {item.label}
              </Typography>
            </a>
          );
        })}
      </nav>
    </div>
  );
}
