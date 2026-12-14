import type { ReactElement } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import {
  Add,
  ArrowLeft,
  Checkmark,
  Gear,
  Globe,
  ModeDark,
  ModeLight,
  ModeSystem,
} from "@tenstorrent/vesper/icons";
import { Menu } from "@tenstorrent/vesper/menu";
import { useTheme } from "@tenstorrent/vesper/theme-switcher";
import { Toasts } from "@tenstorrent/vesper/toast";
import { Typography } from "@tenstorrent/vesper/typography";

import { AppLogo } from "../shared/app-logo";
import { AwayDateModal } from "./components/AwayDateModal";
import { DeletePlantModal } from "./components/DeletePlantModal";
import { Droplet, Leaf, SproutMark } from "./components/icons";
import { NoteModal, RedateModal } from "./components/PlantDetail";
import { PlantSheet } from "./components/PlantSheet";
import { EmptyState, ErrorState, LoadingState } from "./components/States";
import { now } from "./lib/clock";
import { useWide } from "./lib/hooks";
import { onTodaysList, plantStates } from "./lib/plan";
import {
  Link,
  onLinkClick,
  setParams,
  useLocation,
  withSession,
} from "./lib/router";
import { mode, setHemisphere, useData } from "./lib/store";
import { PlantsPage } from "./pages/PlantsPage";
import { TodayPage } from "./pages/TodayPage";

const close = () => setParams({ open: null, species: null });

const pick = (selected: boolean) =>
  selected ? ("selected" as const) : ("default" as const);

export function App() {
  const data = useData();
  const { path, params } = useLocation();
  const wide = useWide();
  const match = path.match(/^\/plants\/([^/]+)\/?$/);
  const plantId = match ? decodeURIComponent(match[1]) : null;
  const page = path.startsWith("/plants") ? "plants" : "today";
  const open = params.get("open");
  const plant = plantId
    ? (data.plants.find((entry) => entry.id === plantId) ?? null)
    : null;
  const phoneDetail = !wide && plantId !== null && plant !== null;
  // on phones a trip's actions take the tab bar's place
  const phoneTrip =
    !wide && page === "today" && /^\d+$/.test(params.get("away") ?? "");
  const todays = plantStates(data, now()).filter(onTodaysList);
  const toWater = todays.filter((state) => !state.water.wateredToday).length;
  const roundDone = todays.length > 0 && toWater === 0;
  const counts = mode === "normal" || mode === "done";
  const canAdd = mode !== "error" && mode !== "loading";
  // on first run the empty state's own button is the one way to add
  const firstRun = canAdd && data.plants.length === 0;

  let content;
  if (mode === "loading") content = <LoadingState />;
  else if (mode === "error") content = <ErrorState />;
  else if (data.plants.length === 0) content = <EmptyState />;
  else if (page === "plants") content = <PlantsPage plantId={plantId} />;
  else content = <TodayPage />;

  return (
    <>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-vesper-2 focus:left-vesper-2 focus:z-50 focus:rounded-vesper-1 focus:bg-vesper-background-primary focus:p-vesper-2"
      >
        Skip to content
      </a>

      {/* desktop: brand, centered tabs, actions */}
      <header className="hidden border-b border-vesper-border-tertiary lg:block">
        <div className="mx-auto grid h-16 max-w-[75rem] grid-cols-[1fr_auto_1fr] items-center px-vesper-8">
          <Brand />
          <nav aria-label="Main" className="flex h-full gap-vesper-8">
            <NavLink
              to="/"
              current={page === "today"}
              count={counts ? toWater : undefined}
              done={counts && roundDone}
            >
              Today
            </NavLink>
            <NavLink
              to="/plants"
              current={page === "plants"}
              count={counts ? data.plants.length : undefined}
            >
              Plants
            </NavLink>
          </nav>
          <div className="flex items-center justify-end gap-vesper-2">
            {!firstRun && (
              <Button
                size="sm"
                variant="tertiary"
                iconLeft={<Add />}
                disabled={!canAdd}
                onClick={() => setParams({ open: "add" })}
              >
                Add plant
              </Button>
            )}
            <Settings />
          </div>
        </div>
      </header>

      {/* phones: brand or back, and the theme */}
      <header className="sticky top-0 z-20 border-b border-vesper-border-tertiary bg-vesper-background-primary lg:hidden">
        <div className="flex h-14 items-center justify-between px-vesper-4">
          {phoneDetail ? (
            <Typography
              as={Link}
              to="/plants"
              variant="label-md"
              className="sprout-focus -ml-vesper-2 inline-flex min-h-vesper-10 items-center gap-vesper-2 rounded-vesper-1 px-vesper-2 text-vesper-text-primary no-underline"
            >
              <ArrowLeft width={16} height={16} />
              Plants
            </Typography>
          ) : (
            <Brand />
          )}
          <Settings />
        </div>
      </header>

      <main
        id="main"
        className="mx-auto w-full max-w-[75rem] px-vesper-4 pt-vesper-6 pb-[7rem] lg:px-vesper-8 lg:pt-vesper-10 lg:pb-vesper-16"
      >
        {content}
      </main>

      {/* phones: every destination in thumb reach */}
      {!phoneDetail && !phoneTrip && (
        <nav
          aria-label="Main"
          className="sprout-tabbar fixed inset-x-0 bottom-0 z-20 border-t border-vesper-border-tertiary bg-vesper-background-primary lg:hidden"
        >
          <div className="mx-auto grid h-16 max-w-[32rem] grid-cols-3">
            <TabLink to="/" current={page === "today"} icon={<Droplet />}>
              Today
            </TabLink>
            <TabLink to="/plants" current={page === "plants"} icon={<Leaf />}>
              Plants
            </TabLink>
            <button
              type="button"
              disabled={!canAdd}
              className="sprout-focus flex cursor-pointer flex-col items-center justify-center gap-vesper-1 text-vesper-text-tertiary disabled:cursor-default disabled:text-vesper-text-disabled"
              onClick={() => setParams({ open: "add" })}
            >
              <Add width={20} height={20} />
              <Typography as="span" variant="label-sm">
                Add
              </Typography>
            </button>
          </div>
        </nav>
      )}

      <PlantSheet
        open={open === "add" || (open === "edit" && plant !== null)}
        plant={open === "edit" ? plant : null}
        species={params.get("species")}
        onClose={close}
      />
      <DeletePlantModal
        plant={plant}
        open={open === "delete"}
        onClose={close}
      />
      <NoteModal plant={plant} open={open === "note"} onClose={close} />
      <AwayDateModal open={open === "away-date"} />
      <RedateModal
        entryId={params.get("entry")}
        open={open === "date"}
        onClose={() => setParams({ open: null, entry: null })}
      />
      <Toasts />
    </>
  );
}

/** Set-once settings: the theme, and the hemisphere the seasons follow. */
function Settings() {
  const data = useData();
  const [theme, setTheme] = useTheme();
  return (
    <Menu
      as={IconButton}
      variant="ghost"
      size="md"
      icon={<Gear />}
      aria-label="Settings"
      align="end"
      width={240}
      items={[
        {
          text: "Light theme",
          icon: <ModeLight />,
          style: pick(theme === "light"),
          onSelect: () => setTheme("light"),
        },
        {
          text: "Dark theme",
          icon: <ModeDark />,
          style: pick(theme === "dark"),
          onSelect: () => setTheme("dark"),
        },
        {
          text: "Match the system",
          icon: <ModeSystem />,
          style: pick(theme === "system"),
          onSelect: () => setTheme("system"),
        },
        {
          text: "Northern hemisphere",
          description: "Seasons for the schedule",
          icon: <Globe />,
          style: pick(data.hemisphere === "north"),
          onSelect: () => setHemisphere("north"),
        },
        {
          text: "Southern hemisphere",
          icon: <Globe />,
          style: pick(data.hemisphere === "south"),
          onSelect: () => setHemisphere("south"),
        },
      ]}
    />
  );
}

function Brand() {
  return (
    <AppLogo
      name="Sprout"
      mark={<SproutMark width={24} height={24} />}
      href={withSession("/")}
      onClick={onLinkClick("/")}
      className="sprout-focus min-h-vesper-10 justify-self-start rounded-vesper-1 no-underline"
    />
  );
}

function NavLink({
  to,
  current,
  count,
  done = false,
  children,
}: {
  to: string;
  current: boolean;
  count?: number;
  /** when the round is finished, a check takes the count's place, so that the tabs don't shift */
  done?: boolean;
  children: string;
}) {
  return (
    <Typography
      as={Link}
      to={to}
      variant="label-md"
      aria-current={current ? "page" : undefined}
      className={`sprout-focus relative inline-flex h-full items-center gap-vesper-2 no-underline transition-colors duration-vesper-fast after:absolute after:inset-x-0 after:-bottom-px after:h-[2px] ${
        current
          ? "text-vesper-text-primary after:bg-vesper-border-strong"
          : "text-vesper-text-secondary hover:text-vesper-text-primary"
      }`}
    >
      {children}
      {/* a fixed slot, so the tabs don't shift when counts arrive or the round finishes */}
      <span className="inline-flex min-w-[2ch] justify-start text-vesper-text-tertiary tabular-nums">
        {done ? (
          <>
            <Checkmark width={14} height={14} aria-hidden="true" />
            <span className="sr-only">all watered</span>
          </>
        ) : count !== undefined && count > 0 ? (
          <>
            <span className="sr-only">, </span>
            {count}
          </>
        ) : null}
      </span>
    </Typography>
  );
}

function TabLink({
  to,
  current,
  icon,
  children,
}: {
  to: string;
  current: boolean;
  icon: ReactElement;
  children: string;
}) {
  return (
    <Link
      to={to}
      aria-current={current ? "page" : undefined}
      className={`sprout-focus flex flex-col items-center justify-center gap-vesper-1 no-underline ${
        current ? "text-vesper-text-primary" : "text-vesper-text-tertiary"
      }`}
    >
      <span className="size-[20px] [&>svg]:size-full">{icon}</span>
      <Typography as="span" variant={current ? "label-sm-bold" : "label-sm"}>
        {children}
      </Typography>
    </Link>
  );
}
