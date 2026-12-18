import { useEffect, useRef, useState } from "react";

import { Admonition } from "@tenstorrent/vesper/admonition";
import { Button } from "@tenstorrent/vesper/button";
import { FormInputMessage } from "@tenstorrent/vesper/form-input-message";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import { Add, Minus } from "@tenstorrent/vesper/icons";
import { Material } from "@tenstorrent/vesper/material";
import { Modal } from "@tenstorrent/vesper/modal";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { TextInput } from "@tenstorrent/vesper/text-input";
import { addToast } from "@tenstorrent/vesper/toast";
import { Typography } from "@tenstorrent/vesper/typography";

import { Container, PageHeader } from "../components/ui";
import {
  GROUP_STEPS,
  RUNNING_LOW,
  type Tier,
  type TierId,
  WAITLIST_AHEAD,
  groupDiscount,
  money,
  tierById,
} from "../data/tickets";
import { SALES_CLOSE, useNow } from "../lib/clock";
import { useLocation, useSetParams } from "../lib/router";

const INCLUDED = [
  "Both days of talks in Hall A",
  "Workshops and lightning talks in Room B",
  "Breakfast, lunch and coffee both days",
  "The Thursday reception",
  "Recordings of every Hall A talk",
  "Live captions in Hall A",
];

export function Tickets() {
  const { params } = useLocation();
  const setParams = useSetParams();
  const [count, setCount] = useState(6);
  const regular = tierById.regular;
  const off = groupDiscount(count);
  const subtotal = count * regular.price;
  const total = Math.round(subtotal * (1 - off));
  const nextStep = GROUP_STEPS.toReversed().find((step) => count < step.min);

  const checkout = params.get("checkout") as TierId | "waitlist" | null;
  const closed = useNow(60_000) >= SALES_CLOSE;
  const qty = Number(params.get("qty")) || 1;

  return (
    <Container>
      <PageHeader
        title="Tickets"
        facts="Canadian dollars, tax included · Sales close September 10"
      />

      {closed && (
        <Admonition variant="secondary" subtle className="mb-vesper-8">
          Ticket sales closed on September 10. If you have a ticket, bring the
          QR code from your email to registration.
        </Admonition>
      )}
      <fieldset disabled={closed} className="contents">
        {/* tiers: what you can buy first, the sold-out tier last */}
        <div className="grid gap-vesper-4 md:grid-cols-[3fr_2fr]">
          <TierCard
            tier={tierById.regular}
            featured
            onBuy={() => setParams({ checkout: "regular", qty: "1" })}
          />
          <TierCard
            tier={tierById.student}
            onBuy={() => setParams({ checkout: "student", qty: "1" })}
          />
        </div>
        <div className="mt-vesper-4 grid grid-cols-[1fr_auto] items-center gap-x-vesper-6 gap-y-vesper-2 rounded-vesper-2 border border-vesper-border-tertiary px-vesper-4 py-vesper-3 hatch md:grid-cols-[10rem_6rem_1fr_auto] md:px-vesper-6">
          <Typography as="h2" variant="copy-md-bold">
            {tierById.early.name}
          </Typography>
          <Typography
            as="span"
            variant="copy-md"
            className="tabular-nums text-vesper-text-tertiary max-md:hidden"
          >
            {money(tierById.early.price)}
          </Typography>
          <Typography
            variant="copy-sm"
            className="col-span-2 row-start-2 tabular-nums text-vesper-text-secondary md:col-span-1 md:row-start-auto"
          >
            Sold out in April · {WAITLIST_AHEAD} on the waitlist. Seats from
            cancellations go to it in order.
          </Typography>
          <TextButton
            className="relative col-start-2 row-start-1 before:absolute before:-inset-y-3 before:inset-x-0 before:content-[''] md:col-start-auto md:row-start-auto"
            onClick={() => setParams({ checkout: "waitlist" })}
          >
            Join waitlist
          </TextButton>
        </div>
      </fieldset>

      <section className="mt-vesper-12 grid gap-vesper-6 md:grid-cols-[16rem_1fr]">
        <Typography as="h2" variant="label-md-bold">
          Every ticket includes
        </Typography>
        <ul className="grid gap-x-vesper-8 gap-y-vesper-2 sm:grid-cols-2">
          {INCLUDED.map((item) => (
            <Typography
              as="li"
              key={item}
              variant="copy-md"
              className="text-vesper-text-secondary"
            >
              {item}
            </Typography>
          ))}
        </ul>
      </section>

      {/* group discount */}
      <section
        aria-labelledby="group-heading"
        className="mt-vesper-24 grid gap-vesper-10 lg:grid-cols-[1fr_1fr] lg:gap-vesper-16"
      >
        <div className="flex flex-col gap-vesper-6">
          <div className="flex flex-col gap-vesper-2">
            <Typography as="h2" id="group-heading" variant="heading-md">
              Bringing your team
            </Typography>
            <Typography
              variant="copy-md"
              className="max-w-[52ch] text-vesper-text-secondary"
            >
              Regular tickets are 15% off for 5 or more people and 20% off for
              10 or more. You pay once and get a link to assign each seat to a
              name later. Invoices are available for groups.
            </Typography>
          </div>

          <div className="flex flex-col gap-vesper-3">
            <Typography as="label" htmlFor="team-size" variant="label-sm">
              Team size
            </Typography>
            <div className="flex items-center gap-vesper-3">
              <IconButton
                variant="tertiary"
                aria-label="One fewer"
                icon={<Minus width={16} height={16} />}
                disabled={count <= 1}
                onClick={() => setCount((value) => Math.max(1, value - 1))}
              />
              <output
                id="team-size"
                aria-live="polite"
                className="min-w-vesper-12 text-center"
              >
                <Typography
                  as="span"
                  variant="heading-md"
                  className="tabular-nums"
                >
                  {count}
                </Typography>
              </output>
              <IconButton
                variant="tertiary"
                aria-label="One more"
                icon={<Add width={16} height={16} />}
                disabled={count >= 30}
                onClick={() => setCount((value) => Math.min(30, value + 1))}
              />
            </div>
            <Seats count={count} />
          </div>
        </div>

        <Material
          variant="outlined"
          className="flex flex-col gap-vesper-6 self-start p-vesper-6"
        >
          <div className="flex flex-col gap-vesper-1">
            <Typography
              variant="label-sm"
              className="text-vesper-text-tertiary"
            >
              {count} regular {count === 1 ? "ticket" : "tickets"}
            </Typography>
            <p className="m-0 flex flex-wrap items-baseline gap-x-vesper-3 tabular-nums">
              <Typography as="span" variant="heading-lg">
                {money(total)}
              </Typography>
              {off > 0 && (
                <Typography
                  as="span"
                  variant="heading-sm"
                  className="text-vesper-text-tertiary line-through decoration-1"
                >
                  {money(subtotal)}
                </Typography>
              )}
            </p>
            <Typography
              variant="copy-sm"
              className="tabular-nums text-vesper-text-secondary"
            >
              {money(Math.round(total / count))} per person
              {off > 0 && (
                <span className="text-vesper-text-success">
                  {" "}
                  · {Math.round(off * 100)}% off saves {money(subtotal - total)}
                </span>
              )}
            </Typography>
          </div>
          <Typography
            variant="copy-sm"
            className="min-h-[1.4em] text-vesper-text-secondary"
          >
            {nextStep
              ? `Add ${nextStep.min - count} more for ${Math.round(nextStep.off * 100)}% off.`
              : "That's the biggest discount."}
          </Typography>
          <Button
            variant="tertiary"
            className="w-full sm:w-auto sm:self-start"
            onClick={() =>
              setParams({ checkout: "regular", qty: String(count) })
            }
          >
            {count === 1 ? "Buy 1 ticket" : `Buy ${count} tickets`}
          </Button>
        </Material>
      </section>

      {/* transfers and refunds */}
      <section className="mt-vesper-24 grid gap-vesper-6 md:grid-cols-[16rem_1fr]">
        <Typography as="h2" variant="label-md-bold">
          Transfers and refunds
        </Typography>
        <dl className="grid max-w-[44rem] grid-cols-[max-content_1fr] gap-x-vesper-6 gap-y-vesper-3">
          {[
            ["Until August 17", "Full refund, minus a $25 fee"],
            ["Until September 10", "Free transfer to someone else"],
            ["After September 10", "No refunds or transfers"],
          ].map(([when, what]) => (
            <div key={when} className="contents">
              <Typography
                as="dt"
                variant="copy-md"
                className="tabular-nums text-vesper-text-tertiary"
              >
                {when}
              </Typography>
              <Typography as="dd" variant="copy-md">
                {what}
              </Typography>
            </div>
          ))}
        </dl>
      </section>

      <CheckoutModal
        tier={
          checkout && checkout !== "waitlist" ? tierById[checkout] : undefined
        }
        qty={qty}
        onClose={() => setParams({ checkout: null, qty: null })}
      />
      <WaitlistModal
        open={checkout === "waitlist"}
        onClose={() => setParams({ checkout: null, qty: null })}
      />
    </Container>
  );
}

function TierCard({
  tier,
  featured = false,
  onBuy,
}: {
  tier: Tier;
  featured?: boolean;
  onBuy: () => void;
}) {
  const remaining = tier.total - tier.sold;
  const low = tier.sold / tier.total >= RUNNING_LOW;
  return (
    <Material
      variant="outlined"
      className={`flex flex-col gap-vesper-6 ${featured ? "p-vesper-6 md:p-vesper-8" : "p-vesper-6"}`}
    >
      <div className="flex flex-col gap-vesper-2">
        <Typography as="h2" variant="label-md-bold">
          {tier.name}
        </Typography>
        <p className="m-0 tabular-nums">
          <Typography
            as="span"
            variant={featured ? "heading-2xl" : "heading-xl"}
          >
            {money(tier.price)}
          </Typography>
        </p>
        <Typography variant="copy-sm" className="text-vesper-text-secondary">
          {tier.note}
        </Typography>
      </div>
      <div className="mt-auto flex flex-col gap-vesper-2">
        <div className="flex items-baseline justify-between gap-vesper-4">
          <Typography
            as="span"
            variant="label-sm"
            className={`tabular-nums ${low ? "text-vesper-text-warning" : ""}`}
          >
            {remaining} left
          </Typography>
          <Typography
            as="span"
            variant="label-xs"
            className="tabular-nums text-vesper-text-tertiary"
          >
            {tier.sold} of {tier.total} sold
          </Typography>
        </div>
        <SeatMeter sold={tier.sold} total={tier.total} />
      </div>
      <Button
        variant={featured ? "primary" : "tertiary"}
        onClick={onBuy}
        className="w-full sm:w-auto sm:self-start"
      >
        {featured ? "Buy regular" : `Buy ${tier.name.toLowerCase()}`}
      </Button>
    </Material>
  );
}

/** How full a tier is: quiet until it's nearly gone, hatched when it's gone. */
function SeatMeter({ sold, total }: { sold: number; total: number }) {
  const share = sold / total;
  return (
    <div
      aria-hidden="true"
      className={`relative h-vesper-2 overflow-hidden rounded-vesper-1 bg-vesper-tint-neutral-200 ${share >= 1 ? "hatch" : ""}`}
    >
      {share < 1 && (
        <div
          className="h-full rounded-vesper-1"
          style={{
            width: `${share * 100}%`,
            background:
              share >= RUNNING_LOW
                ? "var(--vesper-color-background-warning-base)"
                : "var(--vesper-color-icon-tertiary)",
          }}
        />
      )}
    </div>
  );
}

/** One square per seat, with the discount thresholds marked beneath. */
function Seats({ count }: { count: number }) {
  const shown = Math.max(12, Math.min(30, count + 2));
  return (
    <div
      className="mt-vesper-2 flex flex-wrap gap-x-vesper-1 gap-y-vesper-6 pb-vesper-5"
      aria-hidden="true"
    >
      {Array.from({ length: shown }, (_, i) => {
        const marker = GROUP_STEPS.find((step) => step.min === i + 1);
        return (
          <span key={i} className="relative">
            <span
              className="block size-vesper-4 rounded-vesper-half transition-colors duration-vesper-fast"
              style={{
                background:
                  i < count
                    ? "var(--vesper-color-background-accent-base)"
                    : "var(--vesper-color-tint-neutral-200)",
              }}
            />
            {marker && (
              <span className="absolute top-full left-0 mt-vesper-1 flex flex-col items-start">
                <span className="block h-vesper-1 w-px bg-vesper-border-strong" />
                <Typography
                  as="span"
                  variant="label-xs"
                  className={`mt-vesper-half whitespace-nowrap tabular-nums ${count >= marker.min ? "text-vesper-text-primary" : "text-vesper-text-tertiary"}`}
                >
                  {Math.round(marker.off * 100)}% off
                </Typography>
              </span>
            )}
          </span>
        );
      })}
    </div>
  );
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function CheckoutModal({
  tier,
  qty,
  onClose,
}: {
  tier?: Tier;
  qty: number;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [tried, setTried] = useState(false);
  const nameRef = useRef<HTMLInputElement>(null);
  // keep showing the last tier while the modal animates closed
  const [last, setLast] = useState(tier);
  if (tier && tier !== last) setLast(tier);
  const shown = tier ?? last;

  useEffect(() => {
    if (tier) {
      // each opening starts without errors, in the effect that also focuses the first field
      // oxlint-disable-next-line react/set-state-in-effect
      setTried(false);
      requestAnimationFrame(() => nameRef.current?.focus());
    }
  }, [tier]);

  if (!shown) return null;
  const count = shown.id === "regular" ? qty : 1;
  const off = shown.id === "regular" ? groupDiscount(count) : 0;
  const total = Math.round(count * shown.price * (1 - off));
  const nameError =
    tried && !name.trim() ? "Enter the name for the receipt." : null;
  const emailError =
    tried && !EMAIL.test(email) ? "Enter a valid email address." : null;

  const submit = () => {
    setTried(true);
    if (!name.trim() || !EMAIL.test(email)) return;
    onClose();
    const toast = addToast({ variant: "loading", content: "Placing order…" });
    window.setTimeout(
      () =>
        toast.update({
          variant: "success",
          content: `Order placed. Your ${count > 1 ? `${count} tickets are` : "ticket is"} on the way to ${email}.`,
          timeout: 6000,
        }),
      900,
    );
  };

  return (
    <Modal
      open={Boolean(tier)}
      onOpenChange={(open) => !open && onClose()}
      title={
        count > 1
          ? `Buy ${count} ${shown.name.toLowerCase()} tickets`
          : `Buy a ${shown.name.toLowerCase()} ticket`
      }
      description={`${money(total)} total${off ? `, ${Math.round(off * 100)}% team discount applied` : ""}`}
    >
      <form
        noValidate
        className="flex flex-col gap-vesper-5"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="flex flex-col gap-vesper-2">
          <Typography as="label" htmlFor="buyer-name" variant="label-sm">
            Name
          </Typography>
          <TextInput
            id="buyer-name"
            ref={nameRef}
            value={name}
            autoComplete="name"
            placeholder="Ada Lovelace"
            variant={nameError ? "error" : "default"}
            aria-describedby={nameError ? "buyer-name-error" : undefined}
            onChange={(event) => setName(event.target.value)}
          />
          {nameError && (
            <FormInputMessage id="buyer-name-error" variant="error" size="lg">
              {nameError}
            </FormInputMessage>
          )}
        </div>
        <div className="flex flex-col gap-vesper-2">
          <Typography as="label" htmlFor="buyer-email" variant="label-sm">
            Email
          </Typography>
          <TextInput
            id="buyer-email"
            type="email"
            value={email}
            autoComplete="email"
            placeholder="ada@example.com"
            variant={emailError ? "error" : "default"}
            aria-describedby={
              emailError ? "buyer-email-error" : "buyer-email-help"
            }
            onChange={(event) => setEmail(event.target.value)}
          />
          {emailError ? (
            <FormInputMessage id="buyer-email-error" variant="error" size="lg">
              {emailError}
            </FormInputMessage>
          ) : (
            <Typography
              id="buyer-email-help"
              variant="copy-xs"
              className="text-vesper-text-secondary"
            >
              {count > 1
                ? "The receipt and a link to assign each seat go here."
                : "Your ticket and receipt go here."}
            </Typography>
          )}
        </div>
        <div className="mt-vesper-2 flex justify-end gap-vesper-2">
          <Button type="button" variant="tertiary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Place order</Button>
        </div>
      </form>
    </Modal>
  );
}

function WaitlistModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [email, setEmail] = useState("");
  const [tried, setTried] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (open) {
      // each opening starts without errors, in the effect that also focuses the field
      // oxlint-disable-next-line react/set-state-in-effect
      setTried(false);
      requestAnimationFrame(() => ref.current?.focus());
    }
  }, [open]);
  const error =
    tried && !EMAIL.test(email) ? "Enter a valid email address." : null;

  return (
    <Modal
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="Join the early-bird waitlist"
      description={`${WAITLIST_AHEAD} people are on the waitlist. When a seat opens we email the next person, who has 48 hours to buy it at ${money(tierById.early.price)}.`}
    >
      <form
        noValidate
        className="flex flex-col gap-vesper-5"
        onSubmit={(event) => {
          event.preventDefault();
          setTried(true);
          if (!EMAIL.test(email)) return;
          onClose();
          addToast({
            variant: "success",
            content: `You're number ${WAITLIST_AHEAD + 1} on the waitlist.`,
            timeout: 6000,
          });
        }}
      >
        <div className="flex flex-col gap-vesper-2">
          <Typography as="label" htmlFor="waitlist-email" variant="label-sm">
            Email
          </Typography>
          <TextInput
            id="waitlist-email"
            ref={ref}
            type="email"
            value={email}
            autoComplete="email"
            placeholder="ada@example.com"
            variant={error ? "error" : "default"}
            aria-describedby={error ? "waitlist-error" : undefined}
            onChange={(event) => setEmail(event.target.value)}
          />
          {error && (
            <FormInputMessage id="waitlist-error" variant="error" size="lg">
              {error}
            </FormInputMessage>
          )}
        </div>
        <div className="mt-vesper-2 flex justify-end gap-vesper-2">
          <Button type="button" variant="tertiary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">Join waitlist</Button>
        </div>
      </form>
    </Modal>
  );
}
