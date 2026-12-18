import { useEffect, useRef, useState, type ReactNode } from "react";

import { Badge } from "@tenstorrent/vesper/badge";
import { AITask, Grid, Server, Warning } from "@tenstorrent/vesper/icons";
import { Material } from "@tenstorrent/vesper/material";
import { Modal } from "@tenstorrent/vesper/modal";
import { StatusIndicator } from "@tenstorrent/vesper/status-indicator";
import { Switch } from "@tenstorrent/vesper/switch";
import { ThemeSwitcher } from "@tenstorrent/vesper/theme-switcher";
import { Typography } from "@tenstorrent/vesper/typography";

import { AppLogo, LogoRow } from "../../shared/app-logo";
import { examplePath } from "../../shared/paths";
import { fmtAgo } from "../format";
import { navigate, type Route } from "../router";
import { CURRENT_USER, clusterSummary } from "../sim/derive";
import { actions, useFleet } from "../sim/store";
import { Kbd, useNow } from "./status";

const NAV = [
  { path: "/", label: "Overview", short: "Overview", icon: Grid, key: "o" },
  { path: "/nodes", label: "Nodes", short: "Nodes", icon: Server, key: "n" },
  { path: "/jobs", label: "Jobs", short: "Jobs", icon: AITask, key: "j" },
  {
    path: "/alerts",
    label: "Alerts",
    short: "Alerts",
    icon: Warning,
    key: "a",
  },
] as const;

const SHORTCUT_GROUPS: Array<{
  title: string;
  items: Array<[string[], string]>;
}> = [
  {
    title: "Anywhere",
    items: [
      [["g", "o"], "Go to overview"],
      [["g", "n"], "Go to nodes"],
      [["g", "j"], "Go to jobs"],
      [["g", "a"], "Go to alerts"],
      [["p"], "Pause or resume live updates"],
      [["?"], "Show this list"],
    ],
  },
  {
    title: "Nodes and jobs lists",
    items: [
      [["/"], "Search"],
      [["j", "k"], "Move the row cursor"],
      [["Enter"], "Open the highlighted row"],
      [["x"], "Select the highlighted node"],
      [["Esc"], "Clear search, selection or cursor"],
    ],
  },
  {
    title: "Node page",
    items: [
      [["[", "]"], "Previous or next node"],
      [["c"], "Cordon or uncordon"],
      [["d"], "Drain…"],
      [["r"], "Reboot…"],
      [["Esc"], "Back to the node list"],
    ],
  },
];

export const isTypingTarget = (target: EventTarget | null) => {
  if (!(target instanceof HTMLElement)) return false;
  return (
    target.isContentEditable ||
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT"
  );
};

export const isDialogOpen = () =>
  !!document.querySelector("dialog[open], [role=menu], [role=listbox]");

export function AppShell({
  route,
  children,
}: {
  route: Route;
  children: ReactNode;
}) {
  const state = useFleet();
  const now = useNow();
  const summary = clusterSummary(state);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const pendingG = useRef<number | null>(null);
  const section = "/" + (route.segments[0] ?? "");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target) || isDialogOpen()) return;
      if (pendingG.current !== null) {
        window.clearTimeout(pendingG.current);
        pendingG.current = null;
        const item = NAV.find((n) => n.key === e.key);
        if (item) {
          e.preventDefault();
          navigate(item.path);
        }
        return;
      }
      if (e.key === "g") {
        pendingG.current = window.setTimeout(
          () => (pendingG.current = null),
          1200,
        );
      } else if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen(true);
      } else if (e.key === "p") {
        actions.setLive(!state.live);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [state.live]);

  const counts: Record<string, ReactNode> = {
    "/alerts":
      summary.unacknowledged > 0 ? (
        <Badge size="sm" variant="danger" className="tabular-nums">
          {summary.unacknowledged}
        </Badge>
      ) : null,
    "/nodes":
      summary.counts.offline + summary.counts.degraded > 0 ? (
        <Badge size="sm" variant="warning" subtle className="tabular-nums">
          {summary.counts.offline + summary.counts.degraded}
        </Badge>
      ) : null,
    "/jobs":
      summary.running > 0 ? (
        <Typography
          as="span"
          variant="label-xs-mono"
          className="text-vesper-text-tertiary"
        >
          {summary.running}
        </Typography>
      ) : null,
  };

  const logo = <AppLogo name="Fleet" href={`${examplePath("fleet")}#/`} />;

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <a
        href="#main"
        onClick={(e) => {
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
        className="sr-only rounded-vesper-2 bg-vesper-background-primary px-vesper-4 py-vesper-2 text-vesper-text-primary focus:not-sr-only focus:fixed focus:top-vesper-2 focus:left-vesper-2 focus:z-50 focus:shadow-vesper-focus-ring focus:outline-none"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="hidden shrink-0 border-r border-vesper-border-tertiary bg-vesper-background-primary lg:block lg:w-60">
        <div className="sticky top-0 flex h-screen flex-col">
          <LogoRow>{logo}</LogoRow>
          <div className="flex flex-1 flex-col gap-vesper-6 px-vesper-3 py-vesper-5">
            <nav aria-label="Main">
              <ul className="m-0 flex list-none flex-col gap-vesper-1 p-0">
                {NAV.map((item) => {
                  const active = section === item.path;
                  const Icon = item.icon;
                  return (
                    <li key={item.path}>
                      <a
                        href={`#${item.path}`}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center gap-vesper-3 rounded-vesper-2 px-vesper-3 py-vesper-2 no-underline transition-colors duration-vesper-fast focus-visible:shadow-vesper-focus-ring focus-visible:outline-none ${
                          active
                            ? "bg-vesper-state-neutral-active text-vesper-text-primary"
                            : "text-vesper-text-secondary hover:bg-vesper-state-neutral-hover hover:text-vesper-text-primary"
                        }`}
                      >
                        <Icon width={18} height={18} aria-hidden />
                        <Typography
                          as="span"
                          variant={active ? "label-sm-bold" : "label-sm"}
                          className="flex-1"
                        >
                          {item.label}
                        </Typography>
                        {counts[item.path]}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div className="mt-auto flex flex-col gap-vesper-4">
              <Material className="flex flex-col gap-vesper-3 p-vesper-3">
                <LiveStatus live={state.live} now={now} lastTick={state.now} />
                <Switch
                  size="sm"
                  label="Live updates"
                  checked={state.live}
                  onChange={(e) => actions.setLive(e.target.checked)}
                />
              </Material>
              <ThemeSwitcher size="sm" />
              <div className="flex flex-col gap-vesper-2 px-vesper-1">
                <button
                  type="button"
                  onClick={() => setShortcutsOpen(true)}
                  className="flex w-fit cursor-pointer items-center gap-vesper-1 rounded-vesper-1 text-vesper-text-tertiary hover:text-vesper-text-primary focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
                >
                  <Typography as="span" variant="copy-xxs">
                    Press
                  </Typography>
                  <Kbd>?</Kbd>
                  <Typography as="span" variant="copy-xxs">
                    for shortcuts
                  </Typography>
                </button>
                <Typography
                  variant="copy-xxs"
                  className="text-vesper-text-tertiary"
                >
                  Signed in as{" "}
                  <span className="font-vesper-mono" translate="no">
                    {CURRENT_USER}
                  </span>{" "}
                  · on-call SRE
                </Typography>
              </div>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="flex items-center justify-between gap-vesper-2 border-b border-vesper-border-tertiary bg-vesper-background-primary pt-[env(safe-area-inset-top)] pr-vesper-3 lg:hidden">
        <LogoRow>{logo}</LogoRow>
        <div className="flex items-center gap-vesper-3">
          <LiveStatus
            live={state.live}
            now={now}
            lastTick={state.now}
            compact
          />
          <ThemeSwitcher size="sm" />
        </div>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className="min-w-0 flex-1 px-vesper-4 pt-vesper-6 pb-[calc(var(--vesper-spacing-20)+env(safe-area-inset-bottom))] outline-none sm:px-vesper-8 lg:py-vesper-8"
      >
        <div className="mx-auto max-w-[1440px]">{children}</div>
      </main>

      {/* Mobile bottom tab bar */}
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-vesper-border-tertiary bg-vesper-background-primary pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <ul className="m-0 grid list-none grid-cols-4 p-0">
          {NAV.map((item) => {
            const active = section === item.path;
            const Icon = item.icon;
            return (
              <li key={item.path}>
                <a
                  href={`#${item.path}`}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex flex-col items-center gap-vesper-1 py-vesper-2 no-underline focus-visible:shadow-vesper-focus-ring focus-visible:outline-none ${
                    active
                      ? "text-vesper-text-primary"
                      : "text-vesper-text-tertiary"
                  }`}
                >
                  <span className="relative">
                    <Icon width={22} height={22} aria-hidden />
                    {counts[item.path] && item.path !== "/jobs" && (
                      <span className="absolute -top-vesper-2 left-vesper-4">
                        {counts[item.path]}
                      </span>
                    )}
                  </span>
                  <Typography
                    as="span"
                    variant={active ? "label-xxs-bold" : "label-xxs"}
                  >
                    {item.short}
                  </Typography>
                </a>
              </li>
            );
          })}
        </ul>
      </nav>

      <Modal
        open={shortcutsOpen}
        onOpenChange={setShortcutsOpen}
        closeOnClickOutside
        width={480}
        title="Keyboard shortcuts"
        description="Shortcuts are ignored while you’re typing in a field."
      >
        <div className="flex flex-col gap-vesper-5">
          {SHORTCUT_GROUPS.map((group) => (
            <section key={group.title} className="flex flex-col gap-vesper-2">
              <Typography
                as="h3"
                variant="label-xs"
                className="text-vesper-text-tertiary"
              >
                {group.title}
              </Typography>
              <ul className="m-0 flex list-none flex-col gap-vesper-2 p-0">
                {group.items.map(([keys, label]) => (
                  <li
                    key={label}
                    className="flex items-center justify-between gap-vesper-4"
                  >
                    <Typography as="span" variant="copy-sm">
                      {label}
                    </Typography>
                    <span className="flex items-center gap-vesper-1">
                      {keys.map((k, i) => (
                        <span
                          key={k}
                          className="flex items-center gap-vesper-1"
                        >
                          {i > 0 && (
                            <Typography
                              as="span"
                              variant="copy-xxs"
                              className="text-vesper-text-tertiary"
                            >
                              {keys[0] === "g" ? "then" : "/"}
                            </Typography>
                          )}
                          <Kbd>{k}</Kbd>
                        </span>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Modal>
    </div>
  );
}

function LiveStatus({
  live,
  now,
  lastTick,
  compact,
}: {
  live: boolean;
  now: number;
  lastTick: number;
  compact?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-vesper-2">
      <StatusIndicator
        label={live ? "Live" : "Paused"}
        state={live ? "ready" : "cancelled"}
        animated={live}
      />
      {!compact && (
        <Typography
          as="span"
          variant="label-xxs-mono"
          className="text-vesper-text-tertiary"
        >
          {live
            ? `updated ${fmtAgo(lastTick, now)}`
            : `paused ${fmtAgo(lastTick, now)}`}
        </Typography>
      )}
    </div>
  );
}
