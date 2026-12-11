import { useEffect, useRef, useState, type FormEvent } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Choicebox } from "@tenstorrent/vesper/choicebox";
import { FormInputMessage } from "@tenstorrent/vesper/form-input-message";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import {
  Download,
  ModelDeepSeek,
  ModelLlama,
  ModelOpenAI,
  ModelQwen,
  WarningSolid,
} from "@tenstorrent/vesper/icons";
import { Material } from "@tenstorrent/vesper/material";
import { Modal } from "@tenstorrent/vesper/modal";
import { Skeleton } from "@tenstorrent/vesper/skeleton";
import { Table } from "@tenstorrent/vesper/table";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { addToast } from "@tenstorrent/vesper/toast";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Tooltip } from "@tenstorrent/vesper/tooltip";
import { Typography } from "@tenstorrent/vesper/typography";

import { Meter, SpendChart, SplitBar } from "../components/drawings";
import { Field, PageHeader, Panel, Section } from "../components/ui";
import {
  DAY,
  MODEL_SPEND,
  PLANS,
  type Invoice,
  type PlanId,
  type State,
} from "../lib/data";
import { day, dayTime, money, money0, short, short2 } from "../lib/format";
import { replaceParams, type Route } from "../lib/router";
import { useNow, useStore } from "../lib/store";
import {
  computeUsage,
  CYCLE_DAYS,
  projectedOn,
  spendByKey,
  type Usage,
} from "../lib/usage";

const LOGOS = {
  llama: ModelLlama,
  deepseek: ModelDeepSeek,
  qwen: ModelQwen,
  openai: ModelOpenAI,
};

const KEY_HUES = ["sky", "purple", "pink", "stone"];

const isPlanId = (value: string): value is PlanId =>
  PLANS.some((p) => p.id === value);

export function BillingPage({ route }: { route: Route }) {
  const { state, update } = useStore();
  const now = useNow();
  const plan = PLANS.find((p) => p.id === state.plan)!;
  const [planOpen, setPlanOpen] = useState(route.params.has("plan"));
  const [cardOpen, setCardOpen] = useState(route.params.has("card"));
  const [editing, setEditing] = useState(route.params.has("limit"));
  const [draft, setDraft] = useState(String(state.spendLimit));
  const loading = route.params.get("state") === "loading";

  const draftValue = Number(draft.replace(/[$,\s]/g, ""));
  const draftValid = Number.isFinite(draftValue) && draftValue > 0;
  // while editing, the whole hero previews the new limit
  const usage = computeUsage(
    state,
    now,
    editing && draftValid ? draftValue : state.spendLimit,
  );

  const clearParam = (name: string) => {
    if (!route.params.has(name)) return;
    const p = new URLSearchParams(route.params);
    p.delete(name);
    replaceParams("billing", p);
  };

  const dayOfCycle = Math.min(CYCLE_DAYS, Math.ceil(usage.elapsed));
  const cycleEndDay = usage.cycleEnd - DAY;

  const startEdit = () => {
    setDraft(String(state.spendLimit));
    setEditing(true);
  };
  const stopEdit = () => {
    setEditing(false);
    clearParam("limit");
  };

  return (
    <div className="flex flex-col gap-vesper-8">
      <PageHeader
        title="Usage & billing"
        facts={`Cycle ${day(usage.cycleStart)} – ${day(cycleEndDay)} · Day ${dayOfCycle} of ${CYCLE_DAYS}`}
      />

      {loading ? (
        <UsageSkeleton />
      ) : (
        <Material
          variant="outlined"
          className="grid lg:grid-cols-[minmax(0,1fr)_20rem]"
        >
          <div className="flex min-w-0 flex-col gap-vesper-6 p-vesper-4 sm:p-vesper-6">
            <div className="flex flex-col gap-vesper-2">
              <Typography
                as="h2"
                variant="label-sm"
                className="text-vesper-text-tertiary"
              >
                Spend this cycle
              </Typography>
              <div className="flex flex-wrap items-baseline gap-x-vesper-2 gap-y-vesper-2 tabular-nums">
                <Typography
                  as="span"
                  variant="display-sm"
                  className="text-[clamp(2.25rem,9vw,3rem)]"
                >
                  {money(usage.spent)}
                </Typography>
                {editing ? (
                  <LimitEditor
                    spent={usage.spent}
                    draft={draft}
                    setDraft={setDraft}
                    onCancel={stopEdit}
                    onSave={(next) => {
                      const previous = state.spendLimit;
                      update((s) => ({ ...s, spendLimit: next }));
                      stopEdit();
                      addToast({
                        content: `Spend limit set to ${money0(next)}`,
                        variant: "success",
                        timeout: 6000,
                        action: {
                          content: "Undo",
                          altText: "Undo limit change",
                          handler: () =>
                            update((s) => ({ ...s, spendLimit: previous })),
                        },
                      });
                    }}
                  />
                ) : (
                  <Typography
                    as="span"
                    variant="heading-sm"
                    className="text-vesper-text-tertiary"
                  >
                    of {money0(state.spendLimit)}
                  </Typography>
                )}
              </div>
              <Outlook
                usage={usage}
                cycleEndDay={cycleEndDay}
                editing={editing}
              />
              <div className="flex min-h-8 flex-wrap items-center gap-x-vesper-4 gap-y-vesper-2">
                <Typography
                  as="span"
                  variant="copy-sm"
                  className="tabular-nums text-vesper-text-secondary"
                >
                  {usage.spent >= usage.lastAtThisPoint ? "+" : "−"}
                  {money0(Math.abs(usage.spent - usage.lastAtThisPoint))} vs.
                  this point last cycle
                </Typography>
                {!editing && (
                  <Button variant="tertiary" size="sm" onClick={startEdit}>
                    Change limit
                  </Button>
                )}
              </div>
            </div>
            <SpendChart
              usage={usage}
              thresholds={state.thresholds.map((t) => t.percent)}
              previewing={
                editing && draftValid && draftValue !== state.spendLimit
              }
            />
          </div>

          <div className="flex flex-col gap-vesper-6 border-t border-vesper-border-tertiary p-vesper-4 sm:p-vesper-6 lg:border-t-0 lg:border-l">
            <Quota
              label="Tokens"
              value={usage.tokens}
              max={plan.tokens}
              projected={usage.projectedTokens}
              cycleEnd={cycleEndDay}
            />
            <Quota
              label="Requests"
              value={usage.requests}
              max={plan.requests}
              projected={usage.projectedRequests}
              cycleEnd={cycleEndDay}
            />
            <Typography
              variant="copy-xs"
              className="-mt-vesper-3 text-vesper-text-tertiary"
            >
              Past either quota, requests are rejected until the cycle resets.
            </Typography>
            <Breakdown state={state} usage={usage} />
          </div>
        </Material>
      )}

      <Material variant="outlined" className="grid md:grid-cols-2">
        <div className="flex flex-col gap-vesper-3 p-vesper-4 sm:p-vesper-6">
          <div className="flex items-start justify-between gap-vesper-4">
            <Typography as="h2" variant="heading-sm">
              Plan
            </Typography>
            <Button
              variant="tertiary"
              size="sm"
              onClick={() => setPlanOpen(true)}
            >
              Change plan
            </Button>
          </div>
          <p className="m-0">
            <Typography as="span" variant="label-lg-bold">
              {plan.name}
            </Typography>
            <Typography
              as="span"
              variant="label-lg"
              className="ml-vesper-2 text-vesper-text-secondary"
            >
              {plan.fee ? `${money0(plan.fee)} a month` : "No monthly fee"}
            </Typography>
          </p>
          <Typography variant="copy-sm" className="text-vesper-text-secondary">
            {plan.discount < 1
              ? `${Math.round((1 - plan.discount) * 100)}% off list prices`
              : "List prices"}
          </Typography>
        </div>
        <PaymentMethod onUpdate={() => setCardOpen(true)} />
      </Material>

      <Invoices invoices={state.invoices} />

      <ChangePlanModal
        open={planOpen}
        onClose={() => {
          setPlanOpen(false);
          clearParam("plan");
        }}
        onSwitch={(id) => {
          const previous = state.plan;
          update((s) => ({ ...s, plan: id }));
          const next = PLANS.find((p) => p.id === id)!;
          addToast({
            content: `Switched to the ${next.name} plan`,
            variant: "success",
            timeout: 6000,
            action: {
              content: "Undo",
              altText: "Undo plan change",
              handler: () => update((s) => ({ ...s, plan: previous })),
            },
          });
        }}
      />
      <UpdateCardModal
        open={cardOpen}
        onClose={() => {
          setCardOpen(false);
          clearParam("card");
        }}
      />
    </div>
  );
}

/** one sentence: what happens to requests this cycle, with the claim on the date */
function Outlook({
  usage,
  cycleEndDay,
  editing,
}: {
  usage: Usage;
  cycleEndDay: number;
  editing: boolean;
}) {
  const cross = usage.crossesLimitAt;
  if (cross !== null && cross <= CYCLE_DAYS) {
    const at = usage.cycleStart + cross * DAY;
    const hours = Math.round((CYCLE_DAYS - cross) * 24);
    return (
      <p className="m-0 flex flex-wrap items-baseline gap-x-vesper-2 gap-y-vesper-1">
        <Typography
          as="span"
          variant="heading-sm"
          className="inline-flex items-center gap-vesper-2 tabular-nums text-vesper-text-warning"
        >
          <WarningSolid width={16} height={16} aria-hidden="true" />
          Requests pause ~{dayTime(at)}
        </Typography>
        <Typography
          as="span"
          variant="copy-sm"
          className="tabular-nums text-vesper-text-tertiary"
        >
          at this pace, {hours}&nbsp;hours before the cycle resets
        </Typography>
      </p>
    );
  }
  return (
    <Typography
      as="p"
      variant="copy-sm"
      className="m-0 text-vesper-text-secondary"
    >
      {editing && (
        <span className="text-vesper-text-success">No pause this cycle. </span>
      )}
      On pace for{" "}
      <span className="tabular-nums text-vesper-text-primary">
        {money0(usage.projected)}
      </span>{" "}
      by {day(cycleEndDay)}
      {editing ? "." : ", within your limit."}
    </Typography>
  );
}

/** "of $2,000" turns into the input, beside the hero, while the chart previews the new limit */
function LimitEditor({
  spent,
  draft,
  setDraft,
  onCancel,
  onSave,
}: {
  spent: number;
  draft: string;
  setDraft: (v: string) => void;
  onCancel: () => void;
  onSave: (n: number) => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => ref.current?.select(), 30);
    return () => window.clearTimeout(id);
  }, []);
  const n = Number(draft.replace(/[$,\s]/g, ""));
  const error =
    !Number.isFinite(n) || n <= 0
      ? "Enter an amount in dollars."
      : n < spent
        ? `You’ve spent ${money0(spent)} this cycle. Set a limit above that.`
        : null;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!error) onSave(Math.round(n));
  };
  return (
    <form className="contents" onSubmit={submit} noValidate>
      <span className="inline-flex items-center gap-vesper-2 self-center">
        <Typography
          as="label"
          htmlFor="limit"
          variant="heading-sm"
          className="text-vesper-text-tertiary"
        >
          of
        </Typography>
        <TextInput
          id="limit"
          ref={ref}
          size="sm"
          inputMode="decimal"
          className="w-[7.5rem]"
          aria-label="Monthly spend limit"
          iconLeft={
            <Typography
              as="span"
              variant="label-sm"
              className="text-vesper-text-tertiary"
            >
              $
            </Typography>
          }
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && onCancel()}
          variant={touched && error ? "error" : "default"}
          aria-describedby={touched && error ? "limit-error" : undefined}
        />
      </span>
      <span className="inline-flex items-center gap-vesper-2 self-center">
        <Button
          type="submit"
          size="sm"
          className="whitespace-nowrap [&_*]:whitespace-nowrap"
        >
          Save limit
        </Button>
        <Button type="button" variant="tertiary" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      </span>
      {touched && error && (
        <span className="basis-full">
          <FormInputMessage id="limit-error" variant="error" size="lg">
            {error}
          </FormInputMessage>
        </span>
      )}
    </form>
  );
}

function Quota({
  label,
  value,
  max,
  projected,
  cycleEnd,
}: {
  label: string;
  value: number;
  max: number;
  projected: number;
  cycleEnd: number;
}) {
  const pct = Math.round((value / max) * 100);
  const shown = short2(value);
  return (
    <div className="flex flex-col gap-vesper-2">
      <div className="flex items-baseline justify-between gap-vesper-2">
        <Typography
          as="h3"
          variant="label-sm"
          className="text-vesper-text-tertiary"
        >
          {label}
        </Typography>
        <Typography
          as="span"
          variant="label-sm"
          className="tabular-nums text-vesper-text-tertiary"
        >
          {pct}%
        </Typography>
      </div>
      <p className="m-0 tabular-nums">
        <Typography as="span" variant="heading-sm">
          {shown}
        </Typography>
        <Typography
          as="span"
          variant="label-md"
          className="ml-vesper-1 text-vesper-text-tertiary"
        >
          of {short(max)}
        </Typography>
      </p>
      <Meter value={value} max={max} projected={projected} />
      <Typography
        variant="copy-xs"
        className={
          projected > max
            ? "text-vesper-text-warning"
            : "text-vesper-text-secondary"
        }
      >
        {short(projected)} projected by {day(cycleEnd)}
      </Typography>
    </div>
  );
}

function Breakdown({ state, usage }: { state: State; usage: Usage }) {
  const [by, setBy] = useState<"model" | "key">("model");
  const usageSpent = usage.spent - usage.fee;
  const byKey = spendByKey(state, usage);
  const rows =
    by === "model"
      ? MODEL_SPEND.map((m) => ({
          id: m.id,
          name: m.name,
          amount: usageSpent * m.share,
          share: m.share,
          color: `var(--vesper-color-${m.hue}-500)`,
          logo: LOGOS[m.logo],
          mono: false,
        }))
      : state.keys
          .filter((k) => byKey.has(k.id))
          .map((k) => ({
            id: k.id,
            name: k.name,
            amount: byKey.get(k.id)!,
            mono: true,
          }))
          .toSorted((a, b) => b.amount - a.amount)
          .map((r, i) => ({
            ...r,
            share: usageSpent ? r.amount / usageSpent : 0,
            color: `var(--vesper-color-${KEY_HUES[i % KEY_HUES.length]}-500)`,
            logo: null,
          }));

  return (
    <div className="flex flex-col gap-vesper-3 border-t border-vesper-border-tertiary pt-vesper-6">
      <div className="flex items-center justify-between gap-vesper-2">
        <Typography
          as="h3"
          variant="label-sm"
          className="text-vesper-text-tertiary"
        >
          Usage spend
        </Typography>
        <Toggle
          aria-label="Group usage spend"
          options={[
            { value: "model", text: "By model" },
            { value: "key", text: "By key" },
          ]}
          value={by}
          onValueChange={(v) => (v === "model" || v === "key") && setBy(v)}
        />
      </div>
      <SplitBar
        parts={rows.map((r) => ({ id: r.id, share: r.share, color: r.color }))}
      />
      <ul className="flex flex-col gap-vesper-3">
        {rows.map((r) => {
          const Logo = r.logo;
          return (
            <li key={r.id} className="flex items-center gap-vesper-2">
              <span
                aria-hidden="true"
                className="size-vesper-2 shrink-0 rounded-vesper-half"
                style={{ background: r.color }}
              />
              {Logo && (
                <Logo
                  width={16}
                  height={16}
                  aria-hidden="true"
                  className="shrink-0 text-vesper-icon-secondary"
                />
              )}
              <Typography
                as="span"
                variant={r.mono ? "label-sm-mono" : "label-sm"}
                className="min-w-0 flex-1 truncate"
                title={r.name}
                translate="no"
              >
                {r.name}
              </Typography>
              <Typography
                as="span"
                variant="label-sm"
                className="tabular-nums text-vesper-text-secondary"
              >
                {money0(r.amount)}
              </Typography>
            </li>
          );
        })}
      </ul>
      {usage.fee > 0 && (
        <Typography variant="copy-xs" className="text-vesper-text-tertiary">
          Plus the {money0(usage.fee)} plan fee.
        </Typography>
      )}
    </div>
  );
}

function UsageSkeleton() {
  return (
    <Material
      variant="outlined"
      className="grid lg:grid-cols-[minmax(0,1fr)_20rem]"
      aria-busy="true"
      aria-label="Loading usage"
    >
      <div className="flex min-w-0 flex-col gap-vesper-6 p-vesper-4 sm:p-vesper-6">
        <div className="flex flex-col gap-vesper-2">
          <Skeleton height={13} width={120} />
          <Skeleton height={48} width={300} />
          <Skeleton height={24} width="45%" />
          <div className="flex min-h-8 items-center">
            <Skeleton height={14} width={220} />
          </div>
        </div>
        {/* the chart's frame, empty: limit line and baseline, no fill */}
        <div className="flex flex-col gap-vesper-2">
          <div className="relative h-[13rem] border-b border-vesper-border-secondary sm:h-[15rem] lg:h-[17.5rem]">
            <span className="absolute inset-x-0 top-[9%] h-px bg-vesper-border-secondary" />
            <span className="absolute inset-x-0 top-[28%] border-t border-dashed border-vesper-border-tertiary" />
            <span className="absolute inset-x-0 top-[55%] border-t border-dashed border-vesper-border-tertiary" />
          </div>
          <div className="h-vesper-4" />
          <Skeleton height={12} width={240} />
        </div>
      </div>
      <div className="flex flex-col gap-vesper-6 border-t border-vesper-border-tertiary p-vesper-4 sm:p-vesper-6 lg:border-t-0 lg:border-l">
        {[0, 1].map((i) => (
          <div key={i} className="flex flex-col gap-vesper-2">
            <Skeleton height={13} width={70} />
            <Skeleton height={24} width={140} />
            <Skeleton height={8} width="100%" />
            <Skeleton height={12} width={150} />
          </div>
        ))}
        <div className="flex flex-col gap-vesper-3 border-t border-vesper-border-tertiary pt-vesper-6">
          <Skeleton height={40} width="100%" />
          <Skeleton height={8} width="100%" />
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} height={16} width="100%" />
          ))}
          <Skeleton height={12} width={140} />
        </div>
      </div>
    </Material>
  );
}

function cardExpiry(expMonth: number, expYear: number) {
  return `${String(expMonth).padStart(2, "0")}/${String(expYear).slice(-2)}`;
}

function PaymentMethod({ onUpdate }: { onUpdate: () => void }) {
  const { state } = useStore();
  const now = useNow(60_000);
  const { card } = state;
  // a card is valid through the last day of its expiry month
  const expiresAt = new Date(card.expYear, card.expMonth, 1).getTime();
  const soon = expiresAt - now < 30 * DAY;
  return (
    <div className="flex flex-col gap-vesper-3 border-t border-vesper-border-tertiary p-vesper-4 sm:p-vesper-6 md:border-t-0 md:border-l">
      <div className="flex items-start justify-between gap-vesper-4">
        <Typography as="h2" variant="heading-sm">
          Payment method
        </Typography>
        <Button variant="tertiary" size="sm" onClick={onUpdate}>
          Update card
        </Button>
      </div>
      <span className="flex items-center gap-vesper-2">
        <Typography
          as="span"
          variant="label-xxs-mono"
          className="rounded-vesper-half border border-vesper-border-secondary px-vesper-1 py-vesper-half uppercase text-vesper-text-secondary"
        >
          {card.brand}
        </Typography>
        <Typography as="span" variant="label-lg-bold" className="tabular-nums">
          •••• {card.last4}
        </Typography>
        {soon ? (
          <Typography
            as="span"
            variant="label-md"
            className="ml-vesper-2 inline-flex items-center gap-vesper-1 text-vesper-text-warning"
          >
            <WarningSolid width={14} height={14} aria-hidden="true" />
            Expires {cardExpiry(card.expMonth, card.expYear)}
          </Typography>
        ) : (
          <Typography
            as="span"
            variant="label-md"
            className="ml-vesper-2 tabular-nums text-vesper-text-secondary"
          >
            Expires {cardExpiry(card.expMonth, card.expYear)}
          </Typography>
        )}
      </span>
      <Typography variant="copy-sm" className="text-vesper-text-secondary">
        Invoices go to {state.billingEmail}
      </Typography>
    </div>
  );
}

function downloadInvoice(inv: Invoice) {
  const body = [
    `Tenstorrent Cloud invoice ${inv.number}`,
    "Acme Robotics",
    `Period: ${day(inv.periodStart)} – ${day(inv.periodEnd)}`,
    `Amount: ${money(inv.amount)}`,
    `Status: ${inv.status}`,
  ].join("\n");
  const url = URL.createObjectURL(new Blob([body], { type: "text/plain" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${inv.number}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}

function rangeOf(inv: Invoice) {
  const y = new Date(inv.periodEnd).getFullYear();
  const sameYear = y === new Date().getFullYear();
  return `${day(inv.periodStart)} – ${day(inv.periodEnd)}${sameYear ? "" : `, ${y}`}`;
}

const status = (inv: Invoice) => (
  <Typography
    as="span"
    variant="label-sm"
    className={`whitespace-nowrap ${inv.status === "paid" ? "text-vesper-text-tertiary" : "text-vesper-text-secondary"}`}
  >
    {inv.status === "paid" ? "Paid" : "Refunded"}
  </Typography>
);

const download = (inv: Invoice) => (
  <Tooltip content="Download invoice" delayDuration={300}>
    <IconButton
      variant="ghost"
      size="sm"
      icon={<Download width={16} height={16} />}
      aria-label={`Download invoice ${inv.number}`}
      onClick={() => downloadInvoice(inv)}
    />
  </Tooltip>
);

function Invoices({ invoices }: { invoices: Invoice[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? invoices : invoices.slice(0, 3);
  return (
    <Section
      title="Invoices"
      actions={
        invoices.length > 3 && (
          <TextButton
            variant="subtle"
            size="sm"
            className="hit-area"
            onClick={() => setAll((v) => !v)}
            aria-expanded={all}
          >
            {all ? "Show fewer" : `Show all ${invoices.length}`}
          </TextButton>
        )
      }
    >
      <Panel>
        <Table aria-label="Invoices" className="table-plain hidden md:table">
          <thead>
            <tr>
              <th scope="col">
                <Typography
                  as="span"
                  variant="label-sm"
                  className="text-vesper-text-secondary"
                >
                  Cycle
                </Typography>
              </th>
              <th scope="col">
                <Typography
                  as="span"
                  variant="label-sm"
                  className="text-vesper-text-secondary"
                >
                  Invoice
                </Typography>
              </th>
              <th scope="col">
                <Typography
                  as="span"
                  variant="label-sm"
                  className="text-vesper-text-secondary"
                >
                  Status
                </Typography>
              </th>
              <th scope="col" className="text-right">
                <Typography
                  as="span"
                  variant="label-sm"
                  className="text-vesper-text-secondary"
                >
                  Amount
                </Typography>
              </th>
              <th scope="col">
                <span className="sr-only">Download</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {shown.map((inv) => (
              <tr key={inv.id} className="row-hover">
                <th scope="row" className="text-left font-normal">
                  <Typography
                    as="span"
                    variant="label-sm"
                    className="whitespace-nowrap tabular-nums"
                  >
                    {rangeOf(inv)}
                  </Typography>
                </th>
                <td>
                  <Typography
                    as="span"
                    variant="label-sm-mono"
                    className="whitespace-nowrap text-vesper-text-secondary"
                    translate="no"
                  >
                    {inv.number}
                  </Typography>
                </td>
                <td>{status(inv)}</td>
                <td className="text-right">
                  <Typography
                    as="span"
                    variant="label-sm"
                    className="whitespace-nowrap tabular-nums"
                  >
                    {money(inv.amount)}
                  </Typography>
                </td>
                <td className="w-vesper-10 text-right">{download(inv)}</td>
              </tr>
            ))}
          </tbody>
        </Table>
        <ul
          className="flex flex-col px-vesper-4 md:hidden"
          aria-label="Invoices"
        >
          {shown.map((inv) => (
            <li
              key={inv.id}
              className="flex items-center gap-vesper-3 border-b border-vesper-border-tertiary py-vesper-3 last:border-0"
            >
              <div className="flex min-w-0 flex-1 flex-col gap-vesper-2">
                <Typography
                  as="span"
                  variant="label-md"
                  className="tabular-nums"
                >
                  {rangeOf(inv)}
                </Typography>
                <Typography
                  as="span"
                  variant="label-xs-mono"
                  className="text-vesper-text-tertiary"
                  translate="no"
                >
                  {inv.number}
                </Typography>
              </div>
              <div className="flex flex-col items-end gap-vesper-2">
                <Typography
                  as="span"
                  variant="label-md"
                  className="tabular-nums"
                >
                  {money(inv.amount)}
                </Typography>
                {status(inv)}
              </div>
              {download(inv)}
            </li>
          ))}
        </ul>
      </Panel>
    </Section>
  );
}

/* change plan */

function ChangePlanModal({
  open,
  onClose,
  onSwitch,
}: {
  open: boolean;
  onClose: () => void;
  onSwitch: (id: PlanId) => void;
}) {
  const { state } = useStore();
  const usage = computeUsage(state);
  const [choice, setChoice] = useState<PlanId>(state.plan);

  useEffect(() => {
    // start from the current plan each time the modal opens
    // oxlint-disable-next-line react/set-state-in-effect
    if (open) setChoice(state.plan);
  }, [open, state.plan]);

  const next = PLANS.find((p) => p.id === choice)!;
  const current = PLANS.find((p) => p.id === state.plan)!;
  const estimate = projectedOn(choice, state, usage);
  const delta = estimate - usage.projected;
  const fits =
    usage.projectedTokens <= next.tokens &&
    usage.projectedRequests <= next.requests;
  // would requests still pause at the limit on this plan?
  const nextRate = (usage.rate / current.discount) * next.discount;
  const pauseDay =
    estimate > state.spendLimit && nextRate > 0
      ? (state.spendLimit - next.fee) / nextRate
      : null;
  const currentPause = usage.crossesLimitAt;
  const shiftHours =
    pauseDay !== null && currentPause !== null && choice !== state.plan
      ? Math.round((currentPause - pauseDay) * 24)
      : null;

  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      width={520}
      title="Change plan"
      description="Changes apply now. The fee is prorated for the rest of this cycle."
    >
      <div className="flex flex-col gap-vesper-6">
        <Choicebox
          name="plan"
          aria-label="Plan"
          value={choice}
          onChange={(v) => isPlanId(v) && setChoice(v)}
          options={PLANS.map((p) => ({
            value: p.id,
            label: p.id === state.plan ? `${p.name} (current)` : p.name,
            description: p.summary,
          }))}
        />

        <div className="flex flex-col gap-vesper-1 border-t border-vesper-border-tertiary pt-vesper-4">
          <Typography variant="label-sm" className="text-vesper-text-tertiary">
            This cycle on {next.name}, at your current pace
          </Typography>
          <p className="m-0 tabular-nums">
            <Typography as="span" variant="heading-md">
              {money0(estimate)}
            </Typography>
            {choice !== state.plan && (
              <Typography
                as="span"
                variant="label-md"
                className={`ml-vesper-2 ${delta < 0 ? "text-vesper-text-success" : "text-vesper-text-secondary"}`}
              >
                {delta < 0 ? "−" : "+"}
                {money0(Math.abs(delta))} vs. {current.name}
              </Typography>
            )}
          </p>
          {pauseDay !== null ? (
            <div className="flex flex-col gap-vesper-1">
              <Typography
                variant="copy-xs"
                className="inline-flex items-center gap-vesper-1 text-vesper-text-warning"
              >
                <WarningSolid width={12} height={12} aria-hidden="true" />
                Pauses ~{dayTime(usage.cycleStart + pauseDay * DAY)} at your{" "}
                {money0(state.spendLimit)} limit
                {shiftHours !== null && shiftHours > 0 && (
                  <>
                    , {shiftHours}&nbsp;h sooner than on {current.name}
                  </>
                )}
                {shiftHours !== null && shiftHours < 0 && (
                  <>
                    , {-shiftHours}&nbsp;h later than on {current.name}
                  </>
                )}
              </Typography>
              {shiftHours !== null && shiftHours > 0 && (
                <Typography
                  variant="copy-xs"
                  className="text-vesper-text-tertiary"
                >
                  The {money0(next.fee)} fee counts toward the limit. Raise the
                  limit to keep requests running.
                </Typography>
              )}
            </div>
          ) : (
            <Typography variant="copy-xs" className="text-vesper-text-success">
              No pause at your {money0(state.spendLimit)} limit
            </Typography>
          )}
          {!fits && (
            <Typography
              variant="copy-xs"
              className="inline-flex items-center gap-vesper-1 text-vesper-text-warning"
            >
              <WarningSolid width={12} height={12} aria-hidden="true" />
              Your pace is over this plan’s quota. Requests past it are
              rejected.
            </Typography>
          )}
        </div>

        <Typography variant="copy-xs" className="text-vesper-text-secondary">
          Need a dedicated deployment?{" "}
          <a
            href="mailto:sales@tenstorrent.com"
            className="text-vesper-text-link-default underline"
          >
            Talk to sales
          </a>
        </Typography>

        <div className="flex justify-end gap-vesper-2">
          <Button variant="tertiary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={choice === state.plan}
            onClick={() => {
              onSwitch(choice);
              onClose();
            }}
          >
            {choice === state.plan ? "Current plan" : `Switch to ${next.name}`}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/* card */

function UpdateCardModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { state, update } = useStore();
  const now = useNow(60_000);
  const [number, setNumber] = useState("");
  const [exp, setExp] = useState("");
  const [cvc, setCvc] = useState("");
  const [touched, setTouched] = useState(false);
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return undefined;
    // start a fresh form each time the modal opens
    // oxlint-disable-next-line react/set-state-in-effect
    setNumber("");
    setExp("");
    setCvc("");
    setTouched(false);
    const id = window.setTimeout(() => ref.current?.focus(), 60);
    return () => window.clearTimeout(id);
  }, [open]);

  const digits = number.replace(/\D/g, "");
  const m = /^(\d{1,2})\s*\/\s*(\d{2})$/.exec(exp.trim());
  const expMonth = m ? Number(m[1]) : 0;
  const expYear = m ? 2000 + Number(m[2]) : 0;
  const expValid =
    m &&
    expMonth >= 1 &&
    expMonth <= 12 &&
    new Date(expYear, expMonth, 1).getTime() > now;
  const errors = {
    number:
      digits.length < 15 || digits.length > 16
        ? "Enter the 15 or 16 digits on the card."
        : null,
    exp: !expValid ? "Use MM/YY, for a month that hasn’t passed." : null,
    cvc: !/^\d{3,4}$/.test(cvc) ? "Enter the 3 or 4 digits on the back." : null,
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (errors.number || errors.exp || errors.cvc) return;
    update((s) => ({
      ...s,
      card: {
        brand: digits.startsWith("3")
          ? "Amex"
          : digits.startsWith("5")
            ? "Mastercard"
            : "Visa",
        last4: digits.slice(-4),
        expMonth,
        expYear,
        name: s.card.name,
      },
    }));
    addToast({
      content: `Card ending ${digits.slice(-4)} saved`,
      variant: "success",
      timeout: 5000,
    });
    onClose();
  };

  const err = (k: keyof typeof errors) =>
    touched && errors[k] ? (
      <FormInputMessage id={`card-${k}-error`} variant="error" size="lg">
        {errors[k]}
      </FormInputMessage>
    ) : null;

  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title="Update card"
      description={`Replaces the ${state.card.brand} ending ${state.card.last4} for future invoices.`}
    >
      <form className="flex flex-col gap-vesper-4" onSubmit={submit} noValidate>
        <Field id="card-number" label="Card number">
          <TextInput
            id="card-number"
            ref={ref}
            inputMode="numeric"
            autoComplete="cc-number"
            placeholder="4242 4242 4242 4242"
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            variant={touched && errors.number ? "error" : "default"}
            aria-describedby={
              touched && errors.number ? "card-number-error" : undefined
            }
          />
          {err("number")}
        </Field>
        <div className="grid grid-cols-2 gap-vesper-4">
          <Field id="card-exp" label="Expiry">
            <TextInput
              id="card-exp"
              autoComplete="cc-exp"
              placeholder="08/29"
              value={exp}
              onChange={(e) => setExp(e.target.value)}
              variant={touched && errors.exp ? "error" : "default"}
              aria-describedby={
                touched && errors.exp ? "card-exp-error" : undefined
              }
            />
            {err("exp")}
          </Field>
          <Field id="card-cvc" label="CVC">
            <TextInput
              id="card-cvc"
              inputMode="numeric"
              autoComplete="cc-csc"
              placeholder="123"
              value={cvc}
              onChange={(e) => setCvc(e.target.value)}
              variant={touched && errors.cvc ? "error" : "default"}
              aria-describedby={
                touched && errors.cvc ? "card-cvc-error" : undefined
              }
            />
            {err("cvc")}
          </Field>
        </div>
        <div className="flex justify-end gap-vesper-2 pt-vesper-2">
          <Button type="button" variant="tertiary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Save card</Button>
        </div>
      </form>
    </Modal>
  );
}
