import type { ReactNode } from "react";

import {
  Checkmark,
  ClockCountdown,
  List,
  User,
  UserMultiple,
} from "@tenstorrent/vesper/icons";
import { ThemeSwitcher } from "@tenstorrent/vesper/theme-switcher";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import { AppLogo, LogoRow } from "../../shared/app-logo";
import { AGENTS, agentById, ME } from "../data/seed";
import { useCounts, useViewRows, VIEW_LABEL } from "../data/views";
import { useNow } from "../lib/clock";
import {
  appPath,
  HEALTH_PATH,
  inboxPath,
  navigate,
  type Route,
  type ViewId,
} from "../lib/router";
import { STATE_FILL } from "../lib/sla";
import { setUI } from "../lib/ui";
import { AgentAvatar, Kbd } from "./atoms";

/** ↩ drawn on Vesper's 24-unit grid with its 1.5-unit line and square ends */
export function ReplyIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M9 5 3.75 10.25 9 15.5M4.5 10.25H15a5.25 5.25 0 0 1 5.25 5.25V19"
        style={{
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 1.5,
          strokeLinecap: "square",
        }}
      />
    </svg>
  );
}

/** a pulse line for Queue health, in the same style */
export function PulseIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M2.75 12.75h4.5l2.25-6 4.5 11.5 2.5-5.5h4.75"
        style={{
          fill: "none",
          stroke: "currentColor",
          strokeWidth: 1.5,
          strokeLinecap: "square",
          strokeLinejoin: "miter",
        }}
      />
    </svg>
  );
}

/** the Triage mark: three tickets on a rail, the first one due */
export function Logo({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect
        x="1"
        y="1"
        width="22"
        height="22"
        rx="5"
        style={{ fill: "var(--vesper-color-background-inverse-primary)" }}
      />
      <rect
        x="5.5"
        y="6"
        width="2.5"
        height="12"
        rx="0.5"
        style={{ fill: "var(--vesper-color-background-accent-base)" }}
      />
      <rect
        x="10.75"
        y="9"
        width="2.5"
        height="9"
        rx="0.5"
        style={{ fill: "var(--vesper-color-text-inverse-primary)" }}
      />
      <rect
        x="16"
        y="12"
        width="2.5"
        height="6"
        rx="0.5"
        style={{ fill: "var(--vesper-color-text-inverse-secondary)" }}
      />
    </svg>
  );
}

/** the logo lockup: the Triage mark and name, linking to the app's home */
export function TriageLogo() {
  return (
    <AppLogo name="Triage" mark={<Logo size={24} />} href={appPath("/")} />
  );
}

const VIEW_ICON: Record<ViewId, ReactNode> = {
  queue: <List style={{ width: 16, height: 16 }} />,
  mine: <User style={{ width: 16, height: 16 }} />,
  unassigned: <UserMultiple style={{ width: 16, height: 16 }} />,
  waiting: <ReplyIcon />,
  snoozed: <ClockCountdown style={{ width: 16, height: 16 }} />,
  closed: <Checkmark style={{ width: 16, height: 16 }} />,
};

const NAV: ViewId[] = [
  "queue",
  "mine",
  "unassigned",
  "waiting",
  "snoozed",
  "closed",
];

function NavItem({
  icon,
  label,
  count,
  selected,
  href,
  shortcut,
  alert,
}: {
  icon: ReactNode;
  label: string;
  count?: number;
  selected: boolean;
  href: string;
  shortcut: string;
  /** one of these is due within 30 min (amber) or over (red) */
  alert?: { color: string; text: string } | null;
}) {
  return (
    <a
      href={href}
      aria-current={selected ? "page" : undefined}
      title={`${label} (G then ${shortcut})`}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        setUI({ navSheet: false });
        navigate(href);
      }}
      className={`row flex h-vesper-8 items-center gap-vesper-2 rounded-vesper-1 px-vesper-2 no-underline ${
        selected
          ? "bg-vesper-tint-neutral-200 text-vesper-text-primary"
          : "text-vesper-text-secondary"
      }`}
    >
      <span
        className={
          selected ? "text-vesper-icon-primary" : "text-vesper-icon-tertiary"
        }
      >
        {icon}
      </span>
      <Typography as="span" variant="label-md" className="flex-1 truncate">
        {label}
      </Typography>
      {alert && (
        <span
          // the dot is drawn in CSS, and the role gives it a name
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
          role="img"
          aria-label={alert.text}
          title={alert.text}
          className="size-1.5 shrink-0 rounded-full"
          style={{ background: alert.color }}
        />
      )}
      {count !== undefined && count > 0 && (
        <Typography
          as="span"
          variant="label-sm"
          className="tabular-nums text-vesper-text-tertiary"
        >
          {count}
        </Typography>
      )}
    </a>
  );
}

export function Sidebar({
  route,
  inSheet = false,
}: {
  route: Route;
  inSheet?: boolean;
}) {
  const counts = useCounts();
  const me = agentById[ME];
  const now = useNow();
  const mine = useViewRows("mine", now);
  const urgent = mine[0]?.clock;
  const mineAlert =
    urgent && urgent.state !== "ok"
      ? {
          color: STATE_FILL[urgent.state],
          text:
            urgent.state === "over"
              ? "One of yours is past its target"
              : "One of yours is due within 30 min",
        }
      : null;
  const keys: Record<ViewId, string> = {
    queue: "Q",
    mine: "M",
    unassigned: "U",
    waiting: "W",
    snoozed: "S",
    closed: "C",
  };

  const nav = (
    <nav
      aria-label="Views"
      className={`flex min-h-0 flex-col gap-vesper-6 ${inSheet ? "h-full" : "flex-1 px-vesper-3 pt-vesper-2 pb-vesper-3"}`}
    >
      <div className="flex flex-col gap-vesper-2">
        {/* the team whose inbox this is (the sheet's description says it on phones) */}
        {!inSheet && (
          <Typography
            as="span"
            variant="label-xs"
            className="px-vesper-2 text-vesper-text-tertiary"
          >
            Kestrel support
          </Typography>
        )}
        <div className="flex flex-col gap-vesper-half">
          {NAV.map((view) => (
            <NavItem
              key={view}
              icon={VIEW_ICON[view]}
              label={VIEW_LABEL[view]}
              count={view === "closed" ? undefined : counts[view]}
              selected={route.page === "inbox" && route.view === view}
              href={inboxPath(view)}
              shortcut={keys[view]}
              alert={view === "mine" ? mineAlert : null}
            />
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-vesper-half">
        <NavItem
          icon={<PulseIcon />}
          label="Queue health"
          selected={route.page === "health"}
          href={HEALTH_PATH}
          shortcut="H"
        />
      </div>

      <div className="mt-auto flex flex-col gap-vesper-4">
        <div className="flex flex-col gap-vesper-2 px-vesper-2">
          <Typography
            as="h2"
            variant="label-xs"
            className="text-vesper-text-tertiary"
          >
            On shift
          </Typography>
          <div className="flex items-center gap-vesper-1">
            {AGENTS.map((agent) => (
              <Tooltip
                key={agent.id}
                content={agent.onShift ? agent.name : `${agent.name} · away`}
                delayDuration={200}
                wrapWithButton
                aria-label={agent.onShift ? agent.name : `${agent.name}, away`}
                className="rounded-full focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
              >
                <span className={agent.onShift ? "" : "opacity-40"}>
                  <AgentAvatar agent={agent} size={24} />
                </span>
              </Tooltip>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-vesper-2 border-t border-vesper-border-tertiary px-vesper-2 pt-vesper-3">
          <AgentAvatar agent={me} size={24} />
          <div className="flex min-w-0 flex-1 flex-col gap-vesper-1">
            <Typography as="span" variant="label-sm" className="truncate">
              {me.name}
            </Typography>
            <Typography
              as="span"
              variant="label-xs"
              className="truncate text-vesper-text-tertiary"
            >
              {me.role}
            </Typography>
          </div>
        </div>
        <div className="flex items-center justify-between gap-vesper-2 px-vesper-2">
          <button
            type="button"
            onClick={() => setUI({ modal: "shortcuts" })}
            className="kbd-hint flex cursor-pointer items-center gap-vesper-2 rounded-vesper-half border-0 bg-transparent p-0 text-left text-vesper-text-tertiary transition-colors duration-vesper-fast hover:text-vesper-text-primary focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
          >
            <Typography as="span" variant="label-xs">
              Shortcuts
            </Typography>
            <Kbd>?</Kbd>
          </button>
          <ThemeSwitcher size="sm" />
        </div>
      </div>
    </nav>
  );

  // the sheet has its own title, so only the sidebar has the logo row
  if (inSheet) return nav;
  return (
    <div className="flex h-full min-h-0 flex-col bg-vesper-background-secondary">
      <LogoRow>
        <TriageLogo />
      </LogoRow>
      {nav}
    </div>
  );
}
