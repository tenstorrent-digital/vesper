import { useEffect, useRef, useState, type FormEvent } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Checkbox } from "@tenstorrent/vesper/checkbox";
import { FormInputMessage } from "@tenstorrent/vesper/form-input-message";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import {
  Add,
  Checkmark,
  Close,
  Ellipses,
  ErrorSolid,
  Trash,
} from "@tenstorrent/vesper/icons";
import { Material } from "@tenstorrent/vesper/material";
import { Menu } from "@tenstorrent/vesper/menu";
import { Modal } from "@tenstorrent/vesper/modal";
import { Select } from "@tenstorrent/vesper/select";
import { Switch } from "@tenstorrent/vesper/switch";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { addToast } from "@tenstorrent/vesper/toast";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import { Meter } from "../components/drawings";
import { Field, PageHeader, SplitSection } from "../components/ui";
import { DAY, type State, type Threshold, type Webhook } from "../lib/data";
import { ago, day, dayTime, money0 } from "../lib/format";
import { replaceParams, type Route } from "../lib/router";
import { useNow, useStore } from "../lib/store";
import { computeUsage, whenReaches, type Usage } from "../lib/usage";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const RATE_OPTIONS = ["1", "2", "5", "10"].map((v) => ({
  value: v,
  label: `${v}%`,
}));
const WINDOW_OPTIONS = [
  { value: "5", label: "5 minutes" },
  { value: "15", label: "15 minutes" },
  { value: "60", label: "1 hour" },
];

const EVENT_LABEL: Record<Webhook["events"][number], string> = {
  "spend.threshold": "Spend alerts",
  "requests.failed": "Failed requests",
};

const STATUS_TEXT: Record<number, string> = {
  200: "OK",
  404: "Not Found",
  410: "Gone",
  500: "Server Error",
};

function hostOf(url: string) {
  try {
    const u = new URL(url);
    return { host: u.host, path: u.pathname + u.search };
  } catch {
    return { host: url, path: "" };
  }
}

export function NotificationsPage({ route }: { route: Route }) {
  const { state, update } = useStore();
  const now = useNow();
  const usage = computeUsage(state, now);
  // null: closed; "new": add an endpoint; a webhook: replace its URL
  const [endpoint, setEndpoint] = useState<Webhook | "new" | null>(
    route.params.has("webhook") ? "new" : null,
  );

  const sorted = state.thresholds.toSorted((a, b) => a.percent - b.percent);
  const amountOf = (t: Threshold) => (state.spendLimit * t.percent) / 100;
  const failing = state.webhooks.filter((w) => w.failures > 0);
  const hooksFor = (event: Webhook["events"][number]) =>
    state.webhooks.filter((w) => w.events.includes(event)).length;

  const setThreshold = (id: string, patch: Partial<Threshold>) =>
    update((s) => ({
      ...s,
      thresholds: s.thresholds.map((t) =>
        t.id === id ? { ...t, ...patch } : t,
      ),
    }));

  const removeThreshold = (t: Threshold) => {
    update((s) => ({
      ...s,
      thresholds: s.thresholds.filter((x) => x.id !== t.id),
    }));
    addToast({
      content: `${t.percent}% alert removed`,
      timeout: 6000,
      action: {
        content: "Undo",
        altText: "Undo remove",
        handler: () =>
          update((s) => ({ ...s, thresholds: [...s.thresholds, t] })),
      },
    });
  };

  const facts = [
    `${state.recipients.length} email ${state.recipients.length === 1 ? "recipient" : "recipients"}`,
    `${state.webhooks.length} ${state.webhooks.length === 1 ? "webhook" : "webhooks"}`,
  ].join(" · ");

  return (
    <div className="flex flex-col gap-vesper-8">
      <PageHeader title="Notifications" facts={facts} />

      <NextAlert
        state={state}
        usage={usage}
        now={now}
        onFix={(w) => setEndpoint(w)}
      />

      <div>
        <SplitSection
          id="spend"
          title="Spend alerts"
          facts={`Percentages of your ${money0(state.spendLimit)} monthly limit.`}
        >
          <ul className="flex flex-col">
            {sorted.map((t) => {
              const isLimit = t.percent >= 100;
              return (
                <li
                  key={t.id}
                  className="flex flex-wrap items-center gap-x-vesper-6 gap-y-vesper-3 border-b border-vesper-border-tertiary py-vesper-3 first:pt-0 last:border-0"
                >
                  <div className="flex min-w-[10rem] flex-1 flex-col gap-vesper-2">
                    <p className="m-0 tabular-nums">
                      <Typography as="span" variant="label-md-bold">
                        {isLimit ? "Limit" : `${t.percent}%`}
                      </Typography>
                      <Typography
                        as="span"
                        variant="label-md"
                        className="ml-vesper-2 text-vesper-text-tertiary"
                      >
                        {money0(amountOf(t))}
                      </Typography>
                    </p>
                    {isLimit && (
                      <Typography
                        as="span"
                        variant="label-xs"
                        className="text-vesper-text-tertiary"
                      >
                        Requests pause here
                      </Typography>
                    )}
                  </div>
                  <div className="flex items-center gap-vesper-6">
                    <Checkbox
                      size="sm"
                      text="Email"
                      checked={t.email}
                      onChange={(e) =>
                        setThreshold(t.id, { email: e.target.checked })
                      }
                    />
                    <Checkbox
                      size="sm"
                      text={`Webhooks (${hooksFor("spend.threshold")})`}
                      checked={t.webhook}
                      onChange={(e) =>
                        setThreshold(t.id, { webhook: e.target.checked })
                      }
                    />
                    {isLimit ? (
                      <span
                        className="inline-block size-8"
                        aria-hidden="true"
                      />
                    ) : (
                      <Tooltip
                        content={`Remove ${t.percent}% alert`}
                        delayDuration={300}
                      >
                        <IconButton
                          variant="ghost"
                          size="sm"
                          icon={<Trash width={16} height={16} />}
                          aria-label={`Remove ${t.percent}% alert`}
                          onClick={() => removeThreshold(t)}
                        />
                      </Tooltip>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          <AddThreshold />
        </SplitSection>

        <SplitSection
          id="failed"
          title="Failed requests"
          facts="Errors from the API, not from your own code."
        >
          <FailedRequests />
        </SplitSection>

        <SplitSection id="recipients" title="Email recipients">
          <Recipients />
        </SplitSection>

        <SplitSection
          id="webhooks"
          title="Webhooks"
          facts={
            failing.length
              ? `${failing.length} failing`
              : "Signed JSON, sent when an alert fires."
          }
        >
          <Webhooks
            onAdd={() => setEndpoint("new")}
            onFix={(w) => setEndpoint(w)}
          />
        </SplitSection>
      </div>

      <EndpointModal
        target={endpoint}
        onClose={() => {
          setEndpoint(null);
          if (route.params.has("webhook")) {
            const p = new URLSearchParams(route.params);
            p.delete("webhook");
            replaceParams("notifications", p);
          }
        }}
      />
    </div>
  );
}

/** the answer: when the next spend alert goes out, and whether every channel will get it */
function NextAlert({
  state,
  usage,
  now,
  onFix,
}: {
  state: State;
  usage: Usage;
  now: number;
  onFix: (w: Webhook) => void;
}) {
  const sorted = state.thresholds.toSorted((a, b) => a.percent - b.percent);
  const next = sorted.find(
    (t) => (state.spendLimit * t.percent) / 100 > usage.spent,
  );
  const amount = next ? (state.spendLimit * next.percent) / 100 : 0;
  const when = next ? whenReaches(usage, amount) : null;
  const at = when ? usage.cycleStart + when.d * DAY : null;
  const daysAway = at ? Math.max(0, Math.round((at - now) / DAY)) : null;

  const route: {
    id: string;
    label: string;
    mono: boolean;
    problem: string | null;
    webhook?: Webhook;
  }[] = next
    ? [
        ...(next.email
          ? state.recipients.map((r) => ({
              id: r,
              label: r,
              mono: false,
              problem: null,
            }))
          : []),
        ...(next.webhook
          ? state.webhooks
              .filter((w) => w.events.includes("spend.threshold"))
              .map((w) => ({
                id: w.id,
                label: hostOf(w.url).host,
                mono: true,
                webhook: w,
                problem:
                  w.failures > 0
                    ? `${w.lastDelivery?.status ?? ""} ${STATUS_TEXT[w.lastDelivery?.status ?? 0] ?? ""}`.trim() +
                      " · won’t receive it"
                    : null,
              }))
          : []),
      ]
    : [];

  return (
    <Material
      variant="outlined"
      className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]"
    >
      <div className="flex min-w-0 flex-col gap-vesper-6 p-vesper-4 sm:p-vesper-6">
        <div className="flex flex-col gap-vesper-2">
          <Typography
            as="h2"
            variant="label-sm"
            className="text-vesper-text-tertiary"
          >
            Next spend alert
          </Typography>
          {next ? (
            <>
              <p className="m-0 flex flex-wrap items-baseline gap-x-vesper-3 tabular-nums">
                <Typography as="span" variant="heading-xl">
                  {at ? day(at) : "Not this cycle"}
                </Typography>
                {daysAway !== null && (
                  <Typography
                    as="span"
                    variant="heading-sm"
                    className="text-vesper-text-tertiary"
                  >
                    {daysAway === 0
                      ? "today"
                      : daysAway === 1
                        ? "tomorrow"
                        : `in ${daysAway} days`}
                  </Typography>
                )}
              </p>
              <Typography
                variant="copy-sm"
                className="tabular-nums text-vesper-text-secondary"
              >
                When spend reaches {money0(amount)},{" "}
                {next.percent >= 100
                  ? "your limit"
                  : `${next.percent}% of your limit`}
                .
              </Typography>
            </>
          ) : (
            <Typography variant="heading-md">
              Every spend alert has fired this cycle
            </Typography>
          )}
        </div>
        <ThresholdMeter state={state} usage={usage} next={next?.id} />
      </div>

      <div className="flex flex-col gap-vesper-3 border-t border-vesper-border-tertiary p-vesper-4 sm:p-vesper-6 lg:border-t-0 lg:border-l">
        <Typography
          as="h3"
          variant="label-sm"
          className="text-vesper-text-tertiary"
        >
          Goes to
        </Typography>
        {route.length === 0 ? (
          <Typography variant="copy-sm" className="text-vesper-text-warning">
            No channels. Turn on email or webhook for this alert below.
          </Typography>
        ) : (
          <ul className="flex flex-col gap-vesper-3">
            {route.map((r) => (
              <li key={r.id} className="flex items-start gap-vesper-2">
                {r.problem ? (
                  <ErrorSolid
                    width={16}
                    height={16}
                    className="mt-px shrink-0 text-vesper-icon-error"
                    aria-hidden="true"
                  />
                ) : (
                  <Checkmark
                    width={16}
                    height={16}
                    className="mt-px shrink-0 text-vesper-icon-tertiary"
                    aria-hidden="true"
                  />
                )}
                <span className="flex min-w-0 flex-1 flex-col gap-vesper-1">
                  <Typography
                    as="span"
                    variant={r.mono ? "label-sm-mono" : "label-sm"}
                    className={`truncate ${r.problem ? "text-vesper-text-error" : ""}`}
                    translate={r.mono ? "no" : undefined}
                  >
                    {r.label}
                  </Typography>
                  {r.problem && (
                    <Typography
                      as="span"
                      variant="copy-xs"
                      className="text-vesper-text-error"
                    >
                      {r.problem}
                    </Typography>
                  )}
                </span>
                {r.problem && r.webhook && (
                  <Button
                    size="xs"
                    variant="tertiary"
                    onClick={() => onFix(r.webhook!)}
                  >
                    Replace URL
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </Material>
  );
}

/** current spend on the limit, with each alert's tick labeled with when it goes out */
function ThresholdMeter({
  state,
  usage,
  next,
}: {
  state: State;
  usage: Usage;
  next?: string;
}) {
  const sorted = state.thresholds.toSorted((a, b) => a.percent - b.percent);
  const share = Math.min(1, usage.spent / state.spendLimit);
  const whenLabel = (t: Threshold) => {
    const when = whenReaches(usage, (state.spendLimit * t.percent) / 100);
    if (!when) return "Not this cycle";
    const at = usage.cycleStart + when.d * DAY;
    if (when.past) return `Sent ${day(at)}`;
    return t.percent >= 100 ? `Pauses ~${dayTime(at)}` : `~${day(at)}`;
  };
  return (
    <div className="flex flex-col gap-vesper-2">
      <div className="relative h-vesper-4">
        <Typography
          as="span"
          variant="label-xs-bold"
          className="absolute bottom-0 -translate-x-1/2 whitespace-nowrap tabular-nums"
          style={{ left: `${Math.min(90, Math.max(10, share * 100))}%` }}
        >
          Now {money0(usage.spent)}
        </Typography>
      </div>
      <Meter
        value={usage.spent}
        max={state.spendLimit}
        projected={usage.projected}
        marks={sorted.map((t) => (state.spendLimit * t.percent) / 100)}
        size="lg"
      />
      <div className="relative h-vesper-4 sm:h-vesper-12">
        {sorted.map((t) => {
          const isNext = t.id === next;
          return (
            <span
              key={t.id}
              className={`absolute top-0 flex flex-col gap-vesper-1 whitespace-nowrap ${
                t.percent >= 100
                  ? "-translate-x-full items-end"
                  : "-translate-x-1/2 items-center"
              }`}
              style={{ left: `${Math.min(100, t.percent)}%` }}
            >
              <Typography
                as="span"
                variant={isNext ? "label-xs-bold" : "label-xs"}
                className={`whitespace-nowrap tabular-nums ${isNext ? "text-vesper-text-primary" : "text-vesper-text-tertiary"}`}
              >
                {t.percent >= 100 ? "Limit" : `${t.percent}%`}
              </Typography>
              {/* the limit's date is the longest label, and it runs back over the
                  last alert's date: give it a line of its own below the others */}
              {t.percent >= 100 && (
                <span aria-hidden className="hidden h-vesper-3 sm:block" />
              )}
              <Typography
                as="span"
                variant={isNext ? "label-xs-bold" : "label-xs"}
                className={`hidden whitespace-nowrap tabular-nums sm:inline ${
                  isNext
                    ? "text-vesper-text-primary"
                    : t.percent >= 100
                      ? "text-vesper-text-warning"
                      : "text-vesper-text-tertiary"
                }`}
              >
                {whenLabel(t)}
              </Typography>
            </span>
          );
        })}
      </div>
      {/* phones: the same dates as a short list, since tick labels would collide */}
      <dl className="m-0 grid grid-cols-[max-content_1fr] gap-x-vesper-4 gap-y-vesper-2 sm:hidden">
        {sorted.map((t) => (
          <div key={t.id} className="contents">
            <Typography
              as="dt"
              variant="label-sm"
              className="tabular-nums text-vesper-text-tertiary"
            >
              {t.percent >= 100 ? "Limit" : `${t.percent}%`}
            </Typography>
            <Typography
              as="dd"
              variant={t.id === next ? "label-sm-bold" : "label-sm"}
              className={`m-0 tabular-nums ${t.percent >= 100 ? "text-vesper-text-warning" : ""}`}
            >
              {whenLabel(t)}
            </Typography>
          </div>
        ))}
      </dl>
    </div>
  );
}

/** webhook paths often carry secrets (Slack's do): keep the first segment, mask the rest */
function maskPath(path: string) {
  const parts = path.split("/").filter(Boolean);
  if (parts.length <= 1) return path;
  return `/${parts[0]}/••••`;
}

function AddThreshold() {
  const { state, update } = useStore();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const n = Math.round(Number(value.replace("%", "")));
    if (!value.trim() || !Number.isFinite(n) || n < 1 || n > 99) {
      setError("Enter a percentage from 1 to 99.");
      return;
    }
    if (state.thresholds.some((t) => t.percent === n)) {
      setError(`There’s already an alert at ${n}%.`);
      return;
    }
    update((s) => ({
      ...s,
      thresholds: [
        ...s.thresholds,
        {
          id: `t${n}_${Date.now().toString(36)}`,
          percent: n,
          email: true,
          webhook: false,
        },
      ],
    }));
    addToast({
      content: `${n}% alert added`,
      variant: "success",
      timeout: 4000,
    });
    setValue("");
    setError(null);
  };

  return (
    <form
      className="mt-vesper-4 flex flex-col gap-vesper-2"
      onSubmit={submit}
      noValidate
    >
      <Typography as="label" htmlFor="new-threshold" variant="label-sm">
        New alert at
      </Typography>
      <div className="flex items-center gap-vesper-2">
        <TextInput
          id="new-threshold"
          size="sm"
          inputMode="numeric"
          placeholder="90"
          className="w-[6rem]"
          iconRight={
            <Typography
              as="span"
              variant="label-sm"
              className="text-vesper-text-tertiary"
            >
              %
            </Typography>
          }
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError(null);
          }}
          variant={error ? "error" : "default"}
          aria-describedby={error ? "new-threshold-error" : undefined}
        />
        <Button
          type="submit"
          variant="tertiary"
          size="sm"
          iconLeft={<Add width={16} height={16} />}
        >
          Add alert
        </Button>
      </div>
      {error && (
        <FormInputMessage id="new-threshold-error" variant="error" size="lg">
          {error}
        </FormInputMessage>
      )}
    </form>
  );
}

function FailedRequests() {
  const { state, update } = useStore();
  const now = useNow();
  const f = state.failedRequests;
  const set = (patch: Partial<typeof f>) =>
    update((s) => ({
      ...s,
      failedRequests: { ...s.failedRequests, ...patch },
    }));
  return (
    <div className="flex flex-col gap-vesper-6">
      <Switch
        label="Alert on failed requests"
        checked={f.enabled}
        onChange={(e) => set({ enabled: e.target.checked })}
      />
      {f.enabled && (
        <>
          <div className="flex flex-wrap gap-vesper-4">
            <Field id="fr-rate" label="Error rate above">
              <Select
                id="fr-rate"
                size="sm"
                className="w-[7rem]"
                options={RATE_OPTIONS}
                value={f.rate}
                onValueChange={(v) => v && set({ rate: v })}
              />
            </Field>
            <Field id="fr-window" label="For at least">
              <Select
                id="fr-window"
                size="sm"
                className="w-[9.5rem]"
                options={WINDOW_OPTIONS}
                value={f.window}
                onValueChange={(v) => v && set({ window: v })}
              />
            </Field>
          </div>
          <fieldset className="m-0 flex flex-col gap-vesper-3 border-0 p-0">
            <Typography as="legend" variant="label-sm" className="mb-vesper-3">
              Send to
            </Typography>
            <div className="flex flex-wrap gap-vesper-6">
              <Checkbox
                size="sm"
                text="Email"
                checked={f.email}
                onChange={(e) => set({ email: e.target.checked })}
              />
              <Checkbox
                size="sm"
                text={`Webhooks (${state.webhooks.filter((w) => w.events.includes("requests.failed")).length})`}
                checked={f.webhook}
                onChange={(e) => set({ webhook: e.target.checked })}
              />
            </div>
          </fieldset>
          <Typography variant="copy-xs" className="text-vesper-text-secondary">
            Last sent {day(now - 6 * DAY)}: 5.8% of requests to{" "}
            <span translate="no">llama-3.3-70b</span> failed for 22 minutes.
          </Typography>
        </>
      )}
    </div>
  );
}

function Recipients() {
  const { state, update } = useStore();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  const remove = (email: string) => {
    const index = state.recipients.indexOf(email);
    update((s) => ({
      ...s,
      recipients: s.recipients.filter((r) => r !== email),
    }));
    addToast({
      content: `${email} removed`,
      timeout: 6000,
      action: {
        content: "Undo",
        altText: "Undo remove recipient",
        handler: () =>
          update((s) => {
            const r = [...s.recipients];
            r.splice(index, 0, email);
            return { ...s, recipients: r };
          }),
      },
    });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = value.trim().toLowerCase();
    if (!EMAIL.test(v))
      return setError("Enter an email address, like oncall@company.com.");
    if (state.recipients.includes(v))
      return setError(`${v} already gets alerts.`);
    update((s) => ({ ...s, recipients: [...s.recipients, v] }));
    addToast({ content: `${v} added`, variant: "success", timeout: 4000 });
    setValue("");
    setError(null);
  };

  return (
    <div className="flex flex-col gap-vesper-4">
      {state.recipients.length > 0 ? (
        <ul className="flex flex-col">
          {state.recipients.map((r) => (
            <li
              key={r}
              className="flex items-center justify-between gap-vesper-3 border-b border-vesper-border-tertiary py-vesper-2 first:pt-0 last:border-0"
            >
              <Typography as="span" variant="label-md" className="truncate">
                {r}
              </Typography>
              <Tooltip content="Stop sending alerts here" delayDuration={300}>
                <IconButton
                  variant="ghost"
                  size="sm"
                  icon={<Close width={16} height={16} />}
                  aria-label={`Remove ${r}`}
                  onClick={() => remove(r)}
                />
              </Tooltip>
            </li>
          ))}
        </ul>
      ) : (
        <Typography variant="copy-sm" className="text-vesper-text-secondary">
          No one gets alert emails. Add an on-call or team address.
        </Typography>
      )}
      <form
        className="flex max-w-[32rem] flex-col gap-vesper-2"
        onSubmit={submit}
        noValidate
      >
        <Typography as="label" htmlFor="new-recipient" variant="label-sm">
          Add recipient
        </Typography>
        <div className="flex items-center gap-vesper-2">
          <TextInput
            id="new-recipient"
            size="sm"
            type="email"
            placeholder="oncall@acmerobotics.ai"
            className="min-w-0 flex-1"
            value={value}
            onChange={(e) => {
              setValue(e.target.value);
              setError(null);
            }}
            variant={error ? "error" : "default"}
            aria-describedby={error ? "new-recipient-error" : undefined}
          />
          <Button
            type="submit"
            variant="tertiary"
            size="sm"
            iconLeft={<Add width={16} height={16} />}
          >
            Add
          </Button>
        </div>
        {error && (
          <FormInputMessage id="new-recipient-error" variant="error" size="lg">
            {error}
          </FormInputMessage>
        )}
      </form>
    </div>
  );
}

function Webhooks({
  onAdd,
  onFix,
}: {
  onAdd: () => void;
  onFix: (w: Webhook) => void;
}) {
  const { state, update } = useStore();
  const now = useNow();

  const sendTest = (w: Webhook) => {
    const { host } = hostOf(w.url);
    const failing = w.failures > 0;
    const status = failing ? (w.lastDelivery?.status ?? 500) : 200;
    update((s) => ({
      ...s,
      webhooks: s.webhooks.map((x) =>
        x.id === w.id
          ? {
              ...x,
              lastDelivery: { status, at: Date.now() },
              failures: failing ? x.failures + 1 : 0,
            }
          : x,
      ),
    }));
    if (failing) {
      addToast({
        content: `Test to ${host} failed: ${status} ${STATUS_TEXT[status] ?? ""}. The URL no longer accepts events. Replace it with a new one.`,
        variant: "danger",
        action: {
          content: "Replace URL",
          altText: "Replace the endpoint URL",
          handler: () => onFix(w),
        },
      });
    } else {
      addToast({
        content: `Test event delivered to ${host}`,
        variant: "success",
        timeout: 5000,
      });
    }
  };

  const remove = (w: Webhook) => {
    update((s) => ({
      ...s,
      webhooks: s.webhooks.filter((x) => x.id !== w.id),
    }));
    addToast({
      content: `${hostOf(w.url).host} removed`,
      timeout: 6000,
      action: {
        content: "Undo",
        altText: "Undo remove endpoint",
        handler: () => update((s) => ({ ...s, webhooks: [...s.webhooks, w] })),
      },
    });
  };

  return (
    <div className="flex flex-col gap-vesper-4">
      {state.webhooks.length > 0 ? (
        <ul className="flex flex-col">
          {state.webhooks.map((w) => {
            const { host, path } = hostOf(w.url);
            const failing = w.failures > 0;
            return (
              <li
                key={w.id}
                className="flex items-start gap-vesper-3 border-b border-vesper-border-tertiary py-vesper-3 first:pt-0 last:border-0"
              >
                <div className="flex min-w-0 flex-1 flex-col gap-vesper-2">
                  <Typography
                    as="span"
                    variant="label-md-mono"
                    className="truncate"
                    title={`${host}${maskPath(path)}`}
                    translate="no"
                  >
                    {host}
                    <span className="text-vesper-text-tertiary">
                      {maskPath(path)}
                    </span>
                  </Typography>
                  <Typography
                    as="span"
                    variant="label-xs"
                    className="text-vesper-text-tertiary"
                  >
                    {w.events.map((e) => EVENT_LABEL[e]).join(", ")}
                  </Typography>
                  {failing ? (
                    <span className="flex flex-wrap items-center gap-x-vesper-3 gap-y-vesper-1">
                      <Typography
                        as="span"
                        variant="copy-xs"
                        className="inline-flex items-center gap-vesper-1 text-vesper-text-error"
                      >
                        <ErrorSolid width={12} height={12} aria-hidden="true" />
                        {w.failures} failed test pings in a row ·{" "}
                        {w.lastDelivery?.status}{" "}
                        {STATUS_TEXT[w.lastDelivery?.status ?? 0]}{" "}
                        {ago(w.lastDelivery?.at ?? null, now).toLowerCase()}
                      </Typography>
                    </span>
                  ) : (
                    <Typography
                      as="span"
                      variant="copy-xs"
                      className="text-vesper-text-secondary"
                    >
                      {w.lastDelivery
                        ? `Test ping delivered ${ago(w.lastDelivery.at, now).toLowerCase()}`
                        : "No deliveries yet"}
                    </Typography>
                  )}
                </div>
                <Menu
                  as={IconButton}
                  variant="ghost"
                  size="sm"
                  align="end"
                  icon={<Ellipses width={16} height={16} />}
                  aria-label={`Actions for ${host}`}
                  items={[
                    { text: "Send test event", onSelect: () => sendTest(w) },
                    { text: "Replace URL…", onSelect: () => onFix(w) },
                    {
                      text: "Remove endpoint",
                      style: "danger",
                      onSelect: () => remove(w),
                    },
                  ]}
                />
              </li>
            );
          })}
        </ul>
      ) : (
        <Typography variant="copy-sm" className="text-vesper-text-secondary">
          No endpoints yet. Point one at Slack, PagerDuty or your own service.
        </Typography>
      )}
      <div>
        <Button
          variant="tertiary"
          size="sm"
          iconLeft={<Add width={16} height={16} />}
          onClick={onAdd}
        >
          Add endpoint
        </Button>
      </div>
    </div>
  );
}

function EndpointModal({
  target,
  onClose,
}: {
  target: Webhook | "new" | null;
  onClose: () => void;
}) {
  const { update } = useStore();
  const editing = target !== null && target !== "new" ? target : null;
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState<Webhook["events"]>([
    "spend.threshold",
    "requests.failed",
  ]);
  const [touched, setTouched] = useState(false);
  const [test, setTest] = useState<{ status: number; ms: number } | null>(null);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!target) return undefined;
    // start a fresh form for each target
    // oxlint-disable-next-line react/set-state-in-effect
    setUrl("");
    setTest(null);
    setEvents(
      target === "new" ? ["spend.threshold", "requests.failed"] : target.events,
    );
    setTouched(false);
    const id = window.setTimeout(() => ref.current?.focus(), 60);
    return () => window.clearTimeout(id);
    // reset only when the modal opens for a new target
  }, [target]);

  let error: string | null = null;
  try {
    const u = new URL(url.trim());
    if (u.protocol !== "https:") error = "Use an https:// URL.";
    else if (editing && u.href === editing.url)
      error = "That’s the URL that’s failing. Paste the new one.";
  } catch {
    error = "Enter the full URL, starting with https://.";
  }
  const eventsError = events.length === 0 ? "Pick at least one event." : null;

  const toggle = (e: Webhook["events"][number], on: boolean) =>
    setEvents((prev) => (on ? [...prev, e] : prev.filter((x) => x !== e)));

  const submit = (ev: FormEvent) => {
    ev.preventDefault();
    setTouched(true);
    if (error || eventsError) return;
    const host = hostOf(url.trim()).host;
    if (editing) {
      update((s) => ({
        ...s,
        webhooks: s.webhooks.map((w) =>
          w.id === editing.id
            ? {
                ...w,
                url: url.trim(),
                events,
                failures: 0,
                lastDelivery: { status: 200, at: Date.now() },
              }
            : w,
        ),
      }));
      addToast({
        content: `${host} saved. Test event delivered.`,
        variant: "success",
        timeout: 5000,
      });
    } else {
      const hook: Webhook = {
        id: `wh_${Date.now().toString(36)}`,
        url: url.trim(),
        events,
        createdAt: Date.now(),
        lastDelivery: null,
        failures: 0,
      };
      update((s) => ({ ...s, webhooks: [...s.webhooks, hook] }));
      addToast({ content: `${host} added`, variant: "success", timeout: 5000 });
    }
    onClose();
  };

  return (
    <Modal
      open={target !== null}
      onOpenChange={(o) => !o && onClose()}
      width={520}
      title={editing ? "Replace endpoint URL" : "Add webhook endpoint"}
      description={
        editing ? (
          <>
            <span className="font-vesper-mono" translate="no">
              {hostOf(editing.url).host}
            </span>{" "}
            returns {editing.lastDelivery?.status}{" "}
            {STATUS_TEXT[editing.lastDelivery?.status ?? 0]}. We send a test
            event to the new URL when you save.
          </>
        ) : (
          "We POST signed JSON to this URL when an alert fires."
        )
      }
    >
      <form className="flex flex-col gap-vesper-6" onSubmit={submit} noValidate>
        <Field id="wh-url" label={editing ? "New URL" : "Endpoint URL"}>
          <TextInput
            id="wh-url"
            ref={ref}
            type="url"
            placeholder="https://hooks.example.com/tt"
            value={url}
            onChange={(e) => {
              setUrl(e.target.value);
              setTest(null);
            }}
            spellCheck={false}
            className="[&_input]:font-vesper-mono"
            variant={touched && error ? "error" : "default"}
            aria-describedby={touched && error ? "wh-url-error" : "wh-url-test"}
          />
          {touched && error ? (
            <FormInputMessage id="wh-url-error" variant="error" size="lg">
              {error}
            </FormInputMessage>
          ) : (
            <span className="flex min-h-8 items-center gap-vesper-3">
              <Button
                type="button"
                size="xs"
                variant="tertiary"
                disabled={!!error}
                onClick={() => {
                  // mock delivery: a known-dead Slack hook keeps returning 410
                  const dead = url.includes(
                    "hooks.slack.com/services/T024BE7LD",
                  );
                  setTest({
                    status: dead ? 410 : 200,
                    ms: 90 + Math.round(Math.random() * 120),
                  });
                }}
              >
                Send test
              </Button>
              <Typography
                id="wh-url-test"
                as="span"
                variant="copy-xs"
                aria-live="polite"
                className={
                  test
                    ? test.status === 200
                      ? "text-vesper-text-success"
                      : "text-vesper-text-error"
                    : "text-vesper-text-tertiary"
                }
              >
                {test
                  ? `${test.status} ${STATUS_TEXT[test.status] ?? ""} in ${test.ms} ms`
                  : "Posts a signed test event to this URL."}
              </Typography>
            </span>
          )}
        </Field>
        <fieldset className="m-0 flex flex-col gap-vesper-3 border-0 p-0">
          <Typography as="legend" variant="label-sm" className="mb-vesper-3">
            Events
          </Typography>
          <Checkbox
            text="Spend alerts"
            checked={events.includes("spend.threshold")}
            onChange={(e) => toggle("spend.threshold", e.target.checked)}
          />
          <Checkbox
            text="Failed requests"
            checked={events.includes("requests.failed")}
            onChange={(e) => toggle("requests.failed", e.target.checked)}
          />
          {touched && eventsError && (
            <FormInputMessage variant="error" size="lg">
              {eventsError}
            </FormInputMessage>
          )}
        </fieldset>
        <div className="flex justify-end gap-vesper-2">
          <Button type="button" variant="tertiary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">{editing ? "Save URL" : "Add endpoint"}</Button>
        </div>
      </form>
    </Modal>
  );
}
