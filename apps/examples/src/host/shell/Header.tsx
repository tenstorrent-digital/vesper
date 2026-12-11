import { IconButton } from "@tenstorrent/vesper/icon-button";
import {
  Clock as ClockIcon,
  Ellipses,
  Grid,
  List,
  ModeDark,
  ModeLight,
  ModeSystem,
  Reset,
  UserMultiple,
} from "@tenstorrent/vesper/icons";
import { Menu } from "@tenstorrent/vesper/menu";
import { useTheme } from "@tenstorrent/vesper/theme-switcher";
import { Typography } from "@tenstorrent/vesper/typography";

import { AppLogo } from "../../shared/app-logo";
import { waitingQueue } from "../model/derive";
import { fmtClock } from "../model/format";
import { useFloor, useView } from "../model/hooks";
import { homeHref, hrefFor, navigate, type View } from "../model/route";
import { actions, isSnapshot } from "../model/store";
import { HostMark } from "../ui/bits";

const go = (view: View) => (event: React.MouseEvent) => {
  event.preventDefault();
  navigate({
    view,
    explicit: true,
    seat: undefined,
    at: undefined,
    table: undefined,
  });
};

/** The logo goes home in place, with nothing open. A new tab or window still opens its link. */
const goHome = (event: React.MouseEvent) => {
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return;
  event.preventDefault();
  // like a link, going to the page you're on replaces it
  const params = new URLSearchParams(location.search).toString();
  const here = `${location.pathname}${params ? `?${params}` : ""}`;
  navigate(
    {
      explicit: false,
      seat: undefined,
      at: undefined,
      table: undefined,
      text: undefined,
      add: false,
      earlier: false,
    },
    { replace: homeHref() === here },
  );
  // a page load would start at the top too
  window.scrollTo({ top: 0 });
};

function NavLink({
  view,
  current,
  children,
}: {
  view: View;
  current: boolean;
  children: React.ReactNode;
}) {
  return (
    <Typography
      as="a"
      variant="label-md"
      className="app-nav-link"
      href={hrefFor({ view })}
      aria-current={current ? "page" : undefined}
      onClick={go(view)}
    >
      {children}
    </Typography>
  );
}

function MoreMenu() {
  const [theme, setTheme] = useTheme();
  return (
    <Menu
      as={IconButton}
      variant="ghost"
      size="md"
      icon={<Ellipses />}
      aria-label="More"
      align="end"
      width={240}
      items={[
        {
          text: "Light theme",
          icon: <ModeLight />,
          style: theme === "light" ? "selected" : "default",
          onSelect: () => setTheme("light"),
        },
        {
          text: "Dark theme",
          icon: <ModeDark />,
          style: theme === "dark" ? "selected" : "default",
          onSelect: () => setTheme("dark"),
        },
        {
          text: "Match the device",
          icon: <ModeSystem />,
          style: theme === "system" ? "selected" : "default",
          onSelect: () => setTheme("system"),
        },
        {
          text: "Restart the demo night",
          description: isSnapshot
            ? "Rebuilds this snapshot"
            : "Clears your changes tonight",
          icon: <Reset />,
          onSelect: () => actions.reset(),
        },
      ]}
    />
  );
}

/** The header, with the logo and the clock, and the two pages on wide screens. */
export function Header() {
  const view = useView();
  const { now } = useFloor();
  const night = view === "night";
  return (
    <header className="border-vesper-border-tertiary bg-vesper-background-primary px-vesper-5 gap-vesper-4 sticky top-0 z-10 grid h-vesper-14 shrink-0 grid-cols-[1fr_auto_1fr] items-center border-b">
      <AppLogo
        name="Host"
        mark={<HostMark width={24} height={24} />}
        href={homeHref()}
        onClick={goHome}
        className="rounded-vesper-1"
      />
      <nav aria-label="Pages" className="gap-vesper-1 hidden lg:flex">
        <NavLink view="floor" current={!night}>
          Floor
        </NavLink>
        <NavLink view="night" current={night}>
          Tonight
        </NavLink>
      </nav>
      <div className="gap-vesper-2 col-start-3 flex items-center justify-end">
        <Typography
          as="time"
          variant="label-lg"
          dateTime={new Date(now).toISOString()}
          className="text-vesper-text-secondary whitespace-nowrap tabular-nums"
        >
          {fmtClock(now)}
        </Typography>
        <MoreMenu />
      </div>
    </header>
  );
}

/** On phones every page is one tap away, at the bottom. */
export function TabBar() {
  const view = useView();
  const { parties } = useFloor();
  const waiting = waitingQueue(parties).length;
  const tabs: {
    view: View;
    label: string;
    icon: React.ReactNode;
    count?: number;
  }[] = [
    {
      view: "night",
      label: "Tonight",
      icon: <ClockIcon width={20} height={20} />,
    },
    { view: "floor", label: "Floor", icon: <Grid width={20} height={20} /> },
    {
      view: "waiting",
      label: "Waiting",
      icon: <UserMultiple width={20} height={20} />,
      count: waiting,
    },
    {
      view: "reservations",
      label: "Reservations",
      icon: <List width={20} height={20} />,
    },
  ];
  return (
    <nav
      aria-label="Pages"
      className="border-vesper-border-tertiary bg-vesper-background-primary fixed inset-x-0 bottom-0 z-10 flex border-t pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      {tabs.map((tab) => (
        <a
          key={tab.view}
          className="tab-bar-link"
          href={hrefFor({ view: tab.view })}
          aria-current={view === tab.view ? "page" : undefined}
          onClick={go(tab.view)}
        >
          {tab.icon}
          <Typography
            as="span"
            variant="label-xs"
            className="whitespace-nowrap"
          >
            {tab.label}
            {tab.count ? (
              <span className="tabular-nums"> {tab.count}</span>
            ) : null}
          </Typography>
        </a>
      ))}
    </nav>
  );
}
