import type { ReactNode } from "react";

import {
  Bolt,
  Info,
  Lock,
  User,
  UserMultiple,
} from "@tenstorrent/vesper/icons";
import { ThemeSwitcher } from "@tenstorrent/vesper/theme-switcher";
import { Toasts } from "@tenstorrent/vesper/toast";
import { Typography } from "@tenstorrent/vesper/typography";

import { AppLogo, LogoRow } from "../shared/app-logo";
import { examplePath } from "../shared/paths";
import { Initials } from "./components/ui";
import { PLANS } from "./lib/data";
import { useRoute, type Page } from "./lib/router";
import { StoreProvider, useNow, useStore } from "./lib/store";
import { computeUsage } from "./lib/usage";
import { ApiKeysPage } from "./pages/ApiKeys";
import { BillingPage } from "./pages/Billing";
import { NotificationsPage } from "./pages/Notifications";
import { ProfilePage } from "./pages/Profile";
import { TeamPage } from "./pages/Team";

type NavItem = { page: Page; label: string; short: string; icon: ReactNode };

const NAV: NavItem[] = [
  {
    page: "profile",
    label: "Profile",
    short: "Profile",
    icon: <User width={16} height={16} />,
  },
  {
    page: "keys",
    label: "API keys",
    short: "Keys",
    icon: <Lock width={16} height={16} />,
  },
  {
    page: "billing",
    label: "Usage & billing",
    short: "Usage",
    icon: <Bolt width={16} height={16} />,
  },
  {
    page: "team",
    label: "Team",
    short: "Team",
    icon: <UserMultiple width={16} height={16} />,
  },
  {
    page: "notifications",
    label: "Notifications",
    short: "Notifications",
    icon: <Info width={16} height={16} />,
  },
];

export function App() {
  return (
    <StoreProvider>
      <Shell />
      <Toasts />
    </StoreProvider>
  );
}

/** counts and exceptions shown beside each destination */
function useNavMeta(
  demo: string | null,
  page: Page,
): Record<
  Page,
  { count?: number; attention?: { label: string; tone: "warning" | "error" } }
> {
  const { state } = useStore();
  const now = useNow(60_000);
  const usage = computeUsage(state, now);
  const cardExpiry = new Date(
    state.card.expYear,
    state.card.expMonth,
    1,
  ).getTime();
  const billingIssue =
    usage.projected > state.spendLimit
      ? "On pace to reach the spend limit"
      : cardExpiry - now < 30 * 86_400_000
        ? "Card expires soon"
        : undefined;
  const failing = state.webhooks.filter((w) => w.failures > 0).length;
  // the count follows demo states (?state=empty), which empty the page's collection
  const emptied = demo === "empty";
  return {
    profile: {},
    keys: {
      count:
        emptied && page === "keys"
          ? 0
          : state.keys.filter((k) => k.revokedAt === null).length,
    },
    billing: {
      attention: billingIssue
        ? { label: billingIssue, tone: "warning" }
        : undefined,
    },
    team: { count: emptied && page === "team" ? 1 : state.members.length },
    notifications: {
      attention: failing
        ? {
            label: `${failing} webhook ${failing === 1 ? "is" : "are"} failing`,
            tone: "error",
          }
        : undefined,
    },
  };
}

function AttentionDot({
  label,
  tone,
}: {
  label: string;
  tone: "warning" | "error";
}) {
  return (
    <span
      className={`relative inline-flex size-vesper-2 shrink-0 rounded-full ${tone === "error" ? "bg-vesper-icon-error" : "bg-vesper-icon-warning"}`}
      title={label}
    >
      <span className="sr-only">{label}</span>
    </span>
  );
}

function Shell() {
  const route = useRoute();
  const { state } = useStore();
  const meta = useNavMeta(route.params.get("state"), route.page);
  const plan = PLANS.find((p) => p.id === state.plan)!;

  return (
    <div className="grid min-h-svh grid-cols-1 grid-rows-[auto_1fr] lg:grid-cols-[15rem_minmax(0,1fr)] lg:grid-rows-[1fr]">
      <aside className="hidden border-r border-vesper-border-tertiary bg-vesper-background-secondary lg:block">
        <div className="sticky top-0 flex h-svh flex-col">
          <LogoRow>
            <AppLogo
              name="Tenstorrent Cloud"
              href={`${examplePath("settings")}#/`}
            />
          </LogoRow>
          <div className="flex flex-1 flex-col gap-vesper-6 px-vesper-3 pb-vesper-3">
            <div className="flex flex-col px-vesper-2">
              <span className="flex items-center gap-vesper-2">
                <span className="inline-flex size-6 items-center justify-center rounded-vesper-1 bg-vesper-tint-neutral-300">
                  <Typography as="span" variant="label-xxs-bold">
                    AR
                  </Typography>
                </span>
                <span className="flex min-w-0 flex-col gap-vesper-1">
                  <Typography as="span" variant="label-sm" className="truncate">
                    Acme Robotics
                  </Typography>
                  <Typography
                    as="span"
                    variant="label-xs"
                    className="text-vesper-text-tertiary"
                  >
                    {plan.name} plan
                  </Typography>
                </span>
              </span>
            </div>

            <nav aria-label="Settings" className="flex flex-col gap-vesper-1">
              <Typography
                as="h2"
                variant="label-xs-mono"
                className="px-vesper-2 pb-vesper-1 uppercase text-vesper-text-tertiary"
              >
                Settings
              </Typography>
              {NAV.map((item) => {
                const current = route.page === item.page;
                const m = meta[item.page];
                return (
                  <Typography
                    key={item.page}
                    as="a"
                    href={`#/${item.page}`}
                    variant="label-md"
                    aria-current={current ? "page" : undefined}
                    className={`flex h-vesper-8 items-center gap-vesper-2 rounded-vesper-1 px-vesper-2 transition-colors duration-vesper-fast focus-visible:shadow-vesper-focus-ring focus-visible:outline-none ${
                      current
                        ? "bg-vesper-tint-neutral-200 text-vesper-text-primary"
                        : "text-vesper-text-secondary hover:bg-vesper-state-neutral-hover hover:text-vesper-text-primary"
                    }`}
                  >
                    <span
                      className={
                        current
                          ? "text-vesper-icon-primary"
                          : "text-vesper-icon-tertiary"
                      }
                    >
                      {item.icon}
                    </span>
                    <span className="flex-1">{item.label}</span>
                    {m.attention && <AttentionDot {...m.attention} />}
                    {m.count !== undefined && (
                      <span className="tabular-nums text-vesper-text-tertiary">
                        {m.count}
                      </span>
                    )}
                  </Typography>
                );
              })}
            </nav>

            <div className="mt-auto flex flex-col gap-vesper-4 px-vesper-2 pb-vesper-2">
              <ThemeSwitcher size="sm" />
              <a
                href="#/profile"
                className="flex items-center gap-vesper-2 rounded-vesper-1 focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
              >
                {state.profile.avatar ? (
                  <img
                    src={state.profile.avatar}
                    alt=""
                    className="size-8 rounded-full object-cover"
                  />
                ) : (
                  <Initials name={state.profile.name} />
                )}
                <span className="flex min-w-0 flex-col gap-vesper-1">
                  <Typography as="span" variant="label-sm" className="truncate">
                    {state.profile.name}
                  </Typography>
                  <Typography
                    as="span"
                    variant="label-xs"
                    className="truncate text-vesper-text-tertiary"
                  >
                    {state.profile.email}
                  </Typography>
                </span>
              </a>
            </div>
          </div>
        </div>
      </aside>

      {/* phones: a quiet top bar */}
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-vesper-border-tertiary bg-vesper-background-primary pr-vesper-4 lg:hidden">
        <LogoRow>
          <AppLogo
            name="Tenstorrent Cloud"
            href={`${examplePath("settings")}#/`}
          />
        </LogoRow>
        <ThemeSwitcher size="sm" />
      </header>

      <main className="min-w-0 px-vesper-4 pt-vesper-6 pb-[calc(6rem+env(safe-area-inset-bottom))] lg:px-vesper-8 lg:py-vesper-8">
        <div className="mx-auto w-full max-w-[72rem]">
          {route.page === "profile" && <ProfilePage />}
          {route.page === "keys" && <ApiKeysPage route={route} />}
          {route.page === "billing" && <BillingPage route={route} />}
          {route.page === "team" && <TeamPage route={route} />}
          {route.page === "notifications" && (
            <NotificationsPage route={route} />
          )}
        </div>
      </main>

      {/* phones: every destination in a bottom tab bar */}
      <nav
        aria-label="Settings"
        className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-vesper-border-tertiary bg-vesper-background-primary pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {NAV.map((item) => {
          const current = route.page === item.page;
          const m = meta[item.page];
          return (
            <a
              key={item.page}
              href={`#/${item.page}`}
              aria-current={current ? "page" : undefined}
              className={`relative flex min-h-14 flex-col items-center justify-center gap-vesper-1 focus-visible:shadow-vesper-focus-ring focus-visible:outline-none ${
                current
                  ? "text-vesper-text-primary"
                  : "text-vesper-text-tertiary"
              }`}
            >
              <span className="relative">
                {item.icon}
                {m.attention && (
                  <span className="absolute -top-vesper-half -right-vesper-1">
                    <AttentionDot {...m.attention} />
                  </span>
                )}
              </span>
              <Typography as="span" variant="label-xs">
                {item.short}
              </Typography>
              {current && (
                <span className="absolute inset-x-vesper-4 top-0 h-px bg-vesper-border-strong" />
              )}
            </a>
          );
        })}
      </nav>
    </div>
  );
}
