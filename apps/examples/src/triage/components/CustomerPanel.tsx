import { useEffect, useState, type ReactNode } from "react";

import { ArrowUpRight } from "@tenstorrent/vesper/icons";
import { Skeleton } from "@tenstorrent/vesper/skeleton";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Conversation, Customer } from "../data/types";

import { CYCLE_DAY } from "../data/seed";
import { useStore } from "../data/store";
import { DAY } from "../lib/clock";
import {
  dateShort,
  formatCompact,
  formatNumber,
  formatPercent,
  localTime,
  monthYear,
  relative,
  targetLabel,
} from "../lib/format";
import { START_STATE } from "../lib/params";
import { inboxPath, navigate, type ViewId } from "../lib/router";
import { PLAN_LABEL, TARGET } from "../lib/sla";
import { Monogram } from "./atoms";

function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-vesper-3">
      <div className="flex items-center justify-between gap-vesper-2">
        <Typography
          as="h3"
          variant="label-sm-bold"
          className="text-vesper-text-secondary"
        >
          {title}
        </Typography>
        {action}
      </div>
      {children}
    </section>
  );
}

function ExternalLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <Typography
      as="a"
      href={href}
      target="_blank"
      rel="noreferrer"
      variant="label-xs"
      className="-my-vesper-2 inline-flex min-h-vesper-6 items-center gap-vesper-half rounded-vesper-half py-vesper-2 text-vesper-text-tertiary no-underline transition-colors duration-vesper-fast hover:text-vesper-text-primary focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
    >
      {children}
      <ArrowUpRight style={{ width: 12, height: 12 }} aria-hidden="true" />
    </Typography>
  );
}

/** usage toward the plan's limit: neutral until it's nearly out (amber means "due soon" in this app) */
function UsageMeter({ used, limit }: { used: number; limit: number }) {
  const share = Math.min(1, used / limit);
  const fill =
    share >= 0.95
      ? "var(--vesper-color-background-error-base)"
      : "var(--vesper-color-icon-tertiary)";
  return (
    <div
      className="h-1.5 rounded-full bg-vesper-tint-neutral-200"
      aria-hidden="true"
    >
      <div
        className="h-full rounded-full"
        style={{ width: `${share * 100}%`, background: fill }}
      />
    </div>
  );
}

/** quiet below 5%; red only for the hours that are evidence */
const cellFill = (rate: number) =>
  rate >= 5
    ? "var(--vesper-color-background-error-base)"
    : rate >= 1
      ? "var(--vesper-color-icon-tertiary)"
      : "var(--vesper-color-tint-neutral-300)";

function ErrorStrip({ hourly }: { hourly: number[] }) {
  const worst = Math.max(...hourly);
  return (
    <div className="flex flex-col gap-vesper-1">
      <div
        className="grid h-vesper-5 gap-px"
        style={{ gridTemplateColumns: "repeat(24, 1fr)" }}
        // 24 CSS cells drawn as one picture, so there's no <img> to use, and the role names it
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="img"
        aria-label={`Error rate per hour over the last 24 hours, worst hour ${worst.toFixed(1)}%`}
      >
        {hourly.map((rate, i) => (
          <span
            key={i}
            title={`${24 - i} h ago: ${rate.toFixed(1)}% errors`}
            className="rounded-vesper-half"
            style={{ background: cellFill(rate) }}
          />
        ))}
      </div>
      <div className="flex justify-between">
        <Typography
          as="span"
          variant="label-xs"
          className="text-vesper-text-tertiary"
        >
          24 h ago
        </Typography>
        <Typography
          as="span"
          variant="label-xs"
          className="text-vesper-text-tertiary"
        >
          Now
        </Typography>
      </div>
    </div>
  );
}

function ErrorsLegend() {
  const items: [string, string][] = [
    ["var(--vesper-color-tint-neutral-300)", "Under 1%"],
    ["var(--vesper-color-icon-tertiary)", "1–5%"],
    ["var(--vesper-color-background-error-base)", "5% or more"],
  ];
  return (
    <div className="flex flex-wrap gap-x-vesper-3 gap-y-vesper-1">
      {items.map(([color, label]) => (
        <span key={label} className="flex items-center gap-vesper-1">
          <span
            className="size-2 rounded-vesper-half"
            style={{ background: color }}
            aria-hidden="true"
          />
          <Typography
            as="span"
            variant="label-xs"
            className="text-vesper-text-tertiary"
          >
            {label}
          </Typography>
        </span>
      ))}
    </div>
  );
}

function ApiErrors({ customer, now }: { customer: Customer; now: number }) {
  const [phase, setPhase] = useState<"error" | "loading" | "ready">(
    START_STATE === "logs-error" ? "error" : "ready",
  );
  useEffect(() => {
    if (phase !== "loading") return undefined;
    const timer = setTimeout(() => setPhase("ready"), 700);
    return () => clearTimeout(timer);
  }, [phase]);

  if (phase === "error")
    return (
      <div className="flex flex-col items-start gap-vesper-2">
        <Typography variant="copy-sm" className="text-vesper-text-secondary">
          The logs service didn’t answer within 10 seconds.
        </Typography>
        <div className="flex items-center gap-vesper-4">
          <button
            type="button"
            onClick={() => setPhase("loading")}
            className="-my-vesper-2 inline-flex min-h-vesper-6 cursor-pointer items-center rounded-vesper-half border-0 bg-transparent p-0 py-vesper-2 text-vesper-text-tertiary transition-colors duration-vesper-fast hover:text-vesper-text-primary focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
          >
            <Typography as="span" variant="label-xs">
              Retry
            </Typography>
          </button>
        </div>
      </div>
    );
  if (phase === "loading")
    return (
      <div className="flex flex-col gap-vesper-2" aria-busy="true">
        <Skeleton width="100%" height={20} />
        <Skeleton width="80%" height={14} />
        <Skeleton width="60%" height={14} />
      </div>
    );

  return (
    <div className="flex flex-col gap-vesper-3">
      <ErrorStrip hourly={customer.hourly} />
      {customer.hourly.some((rate) => rate >= 1) && <ErrorsLegend />}
      {customer.errors.length ? (
        <ul className="m-0 flex list-none flex-col p-0">
          {customer.errors.map((error) => (
            <li
              key={error.code}
              className="flex flex-col gap-vesper-1 border-b border-vesper-border-tertiary py-vesper-2 last:border-0"
            >
              <Typography
                as="span"
                variant="label-xs-mono"
                className="break-all"
                translate="no"
              >
                {error.status ? `${error.status} ` : ""}
                {error.code}
              </Typography>
              <Typography
                as="span"
                variant="label-xs"
                className="tabular-nums text-vesper-text-tertiary"
              >
                <span className="text-vesper-text-primary">
                  {formatNumber(error.count)}
                </span>{" "}
                · last {relative(now - error.lastSeenMin * 60_000, now)}
              </Typography>
            </li>
          ))}
        </ul>
      ) : (
        <Typography variant="copy-xs" className="text-vesper-text-secondary">
          No errors in the last 24 hours.
        </Typography>
      )}
    </div>
  );
}

function statusWord(conversation: Conversation, now: number) {
  switch (conversation.status) {
    case "open":
      return "Open";
    case "pending":
      return "Waiting on customer";
    case "snoozed":
      return "Snoozed";
    default:
      return conversation.closedAt
        ? `Closed ${relative(conversation.closedAt, now)}`
        : "Closed";
  }
}

const VIEW_OF: Record<Conversation["status"], ViewId> = {
  open: "queue",
  pending: "waiting",
  snoozed: "snoozed",
  closed: "closed",
};

/** the panel's red facts, for when the panel itself is out of sight */
export function customerAlerts(customer: Customer): string[] {
  const alerts: string[] = [];
  if (customer.hourly.slice(-2).some((rate) => rate >= 5))
    alerts.push("API errors");
  const share = customer.usage.used / customer.usage.limit;
  if (share >= 0.95) alerts.push(`Usage ${formatPercent(share)}`);
  return alerts;
}

export function CustomerPanel({
  customer,
  currentId,
  now,
  hideIdentity = false,
}: {
  customer: Customer;
  currentId: string;
  now: number;
  /** the Sheet's title is the customer's name already */
  hideIdentity?: boolean;
}) {
  const conversations = useStore((state) => state.conversations);
  const others = conversations
    .filter((c) => c.customerId === customer.id && c.id !== currentId)
    .toSorted(
      (a, b) => (b.closedAt ?? b.createdAt) - (a.closedAt ?? a.createdAt),
    );
  const share = customer.usage.used / customer.usage.limit;
  const renews = now + (30 - (CYCLE_DAY[customer.id] ?? 15)) * DAY;

  return (
    <div className="flex flex-col gap-vesper-8">
      {hideIdentity ? (
        <Typography variant="copy-xs" className="text-vesper-text-secondary">
          Customer since {monthYear(customer.since)} · {customer.seats} seat
          {customer.seats === 1 ? "" : "s"}
        </Typography>
      ) : (
        <div className="flex items-start gap-vesper-3">
          <Monogram name={customer.name} size={36} />
          <div className="flex min-w-0 flex-col gap-vesper-2">
            <Typography as="h2" variant="heading-xs" className="truncate">
              {customer.name}
            </Typography>
            <Typography
              variant="copy-xs"
              className="text-vesper-text-secondary"
            >
              {PLAN_LABEL[customer.plan]} · {targetLabel(TARGET[customer.plan])}{" "}
              reply target
              <br />
              Customer since {monthYear(customer.since)} · {customer.seats} seat
              {customer.seats === 1 ? "" : "s"}
            </Typography>
          </div>
        </div>
      )}

      <Section title="Contact">
        <div className="flex flex-col gap-vesper-2">
          <Typography as="span" variant="label-md">
            {customer.contact.name}
          </Typography>
          <Typography
            as="span"
            variant="label-sm"
            className="text-vesper-text-secondary"
          >
            {customer.contact.role}
          </Typography>
          <Typography
            as="span"
            variant="label-sm"
            translate="no"
            className="truncate text-vesper-text-secondary"
          >
            {customer.contact.email}
          </Typography>
          <Typography
            as="span"
            variant="label-sm"
            className="tabular-nums text-vesper-text-tertiary"
          >
            {localTime(now, customer.contact.timeZone)} in{" "}
            {customer.contact.city}
          </Typography>
        </div>
      </Section>

      <Section title="Usage this cycle">
        <div className="flex flex-col gap-vesper-2">
          <div className="flex items-baseline justify-between gap-vesper-2">
            <Typography as="span" variant="label-md" className="tabular-nums">
              {formatCompact(customer.usage.used)}
              <span className="text-vesper-text-tertiary">
                {" "}
                of {formatCompact(customer.usage.limit)} pages
              </span>
            </Typography>
            <Typography
              as="span"
              variant="label-sm"
              className={`tabular-nums ${share >= 0.95 ? "text-vesper-text-error" : "text-vesper-text-secondary"}`}
            >
              {formatPercent(share)}
            </Typography>
          </div>
          <UsageMeter used={customer.usage.used} limit={customer.usage.limit} />
          <Typography
            as="span"
            variant="label-xs"
            className="text-vesper-text-tertiary"
          >
            Renews {dateShort(renews)} · {formatNumber(customer.rateLimit)}{" "}
            requests/min
          </Typography>
        </div>
      </Section>

      <Section
        title="API errors, last 24 hours"
        action={
          <ExternalLink
            href={`https://kestrel.dev/admin/orgs/${customer.id}/logs`}
          >
            Logs
          </ExternalLink>
        }
      >
        <ApiErrors customer={customer} now={now} />
      </Section>

      <Section
        title={`Other conversations${others.length ? ` (${others.length})` : ""}`}
      >
        {others.length ? (
          <ul className="m-0 flex list-none flex-col p-0">
            {others.slice(0, 6).map((conversation) => (
              <li
                key={conversation.id}
                className="border-b border-vesper-border-tertiary last:border-0"
              >
                <a
                  href={inboxPath(
                    VIEW_OF[conversation.status],
                    conversation.id,
                  )}
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey) return;
                    event.preventDefault();
                    navigate(
                      inboxPath(VIEW_OF[conversation.status], conversation.id),
                    );
                  }}
                  className="row -mx-vesper-2 flex flex-col gap-vesper-1 rounded-vesper-1 px-vesper-2 py-vesper-2 text-inherit no-underline"
                >
                  <Typography as="span" variant="label-sm" className="truncate">
                    {conversation.subject}
                  </Typography>
                  <Typography
                    as="span"
                    variant="label-xs"
                    className="text-vesper-text-tertiary"
                  >
                    {statusWord(conversation, now)}
                  </Typography>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <Typography variant="copy-xs" className="text-vesper-text-secondary">
            This is their first conversation with us.
          </Typography>
        )}
      </Section>
    </div>
  );
}

export function CustomerPanelSkeleton() {
  return (
    <div className="flex flex-col gap-vesper-8" aria-busy="true">
      <div className="flex gap-vesper-3">
        <Skeleton size={36} />
        <div className="flex flex-1 flex-col gap-vesper-2">
          <Skeleton width="70%" height={16} />
          <Skeleton width="90%" height={12} />
        </div>
      </div>
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex flex-col gap-vesper-2">
          <Skeleton width={100} height={12} />
          <Skeleton width="100%" height={14} />
          <Skeleton width="80%" height={14} />
        </div>
      ))}
    </div>
  );
}
