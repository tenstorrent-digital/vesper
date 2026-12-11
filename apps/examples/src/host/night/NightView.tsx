import { useState, type KeyboardEvent, type PointerEvent } from "react";

import { Material } from "@tenstorrent/vesper/material";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Party } from "../model/types";

import { TABLES } from "../data/floor";
import {
  lateBy,
  nightStats,
  noTableTonight,
  waitingQueue,
  type NightStats,
  type Slot,
} from "../model/derive";
import { fmtDuration, fmtTime, plural } from "../model/format";
import { useFloor } from "../model/hooks";
import { Meter } from "../ui/Meter";

const hourLabel = (ms: number) =>
  new Intl.DateTimeFormat("en-US", { hour: "numeric" })
    .format(ms)
    .replace(" ", "\u00a0");

function slotText(slot: Slot) {
  const range = `${fmtTime(slot.start)}–${fmtTime(slot.end)}`;
  if (slot.past) return `${range} · ${plural(slot.seated, "guest")} seated`;
  if (slot.current)
    return `${range} · ${plural(slot.seated, "guest")} seated · ${slot.booked} booked`;
  return `${range} · ${plural(slot.booked, "guest")} booked`;
}

const PAST_FILL = "var(--vesper-color-tint-neutral-400)";
const BOOKED_FILL = "var(--vesper-color-stone-600)";

/**
 * Guests per 15 minutes across service: seated so far (light), booked still to
 * come (the strong marks), now, and the next rush. The whole chart is one area
 * to scrub (drag or tap), or use the arrow keys.
 */
function ArrivalsChart({ stats, now }: { stats: NightStats; now: number }) {
  const { slots, rush } = stats;
  const [picked, setPicked] = useState<number | null>(null);
  const max = Math.max(1, ...slots.map((slot) => slot.seated + slot.booked));
  const first = slots[0]?.start ?? now;
  const last = slots[slots.length - 1]?.end ?? now;
  const span = Math.max(1, last - first);
  const at = (time: number) =>
    `${Math.min(1, Math.max(0, (time - first) / span)) * 100}%`;
  const resting = slots.findIndex((slot) => slot.current);
  const index =
    picked ??
    (resting === -1 ? slots.findIndex((slot) => !slot.past) : resting);
  const shown = index >= 0 ? slots[index] : undefined;
  const short = rush?.short ?? 0;

  const pick = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const i = Math.floor(
      ((event.clientX - box.left) / box.width) * slots.length,
    );
    setPicked(Math.min(slots.length - 1, Math.max(0, i)));
  };
  const onKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const from = index < 0 ? 0 : index;
    const next =
      event.key === "ArrowRight"
        ? from + 1
        : event.key === "ArrowLeft"
          ? from - 1
          : event.key === "Home"
            ? 0
            : event.key === "End"
              ? slots.length - 1
              : null;
    if (next == null) return;
    event.preventDefault();
    setPicked(Math.min(slots.length - 1, Math.max(0, next)));
  };

  return (
    <figure className="gap-vesper-3 m-0 flex flex-col">
      <div className="gap-x-vesper-4 gap-y-vesper-2 flex flex-wrap items-baseline justify-between">
        <Typography
          as="figcaption"
          variant="label-sm-bold"
          className="whitespace-nowrap"
        >
          Guests per 15 min
        </Typography>
        <Typography
          as="span"
          variant="label-sm"
          aria-live="polite"
          className="text-vesper-text-secondary whitespace-nowrap tabular-nums"
        >
          {shown ? slotText(shown) : "Service is over"}
        </Typography>
      </div>
      <div>
        {/* a pointer or the arrow keys pick a slot, and the line above reads it out */}
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
        <div
          // one chart of slots, named as a group (a fieldset would announce a form)
          // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
          role="group"
          // it takes focus so the arrow keys can move through the slots
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          aria-label="Guests per 15 minutes. Use the arrow keys to read each slot."
          className="gap-vesper-half rounded-vesper-1 focus-visible:shadow-vesper-focus-ring relative flex h-[200px] cursor-crosshair touch-pan-y items-end outline-none lg:h-[220px]"
          onPointerDown={pick}
          onPointerMove={(event) =>
            event.buttons || event.pointerType === "mouse"
              ? pick(event)
              : undefined
          }
          onPointerLeave={(event) =>
            event.pointerType === "mouse" && setPicked(null)
          }
          onKeyDown={onKey}
        >
          {rush && (
            <span
              aria-hidden
              className="rounded-vesper-1 border-vesper-border-primary absolute inset-y-0 border"
              style={{
                left: at(rush.start),
                width: `calc(${at(rush.end)} - ${at(rush.start)})`,
              }}
            />
          )}
          <span
            aria-hidden
            className="border-vesper-border-secondary pointer-events-none absolute inset-x-0 top-0 border-t border-dashed"
          />
          <Typography
            as="span"
            aria-hidden
            variant="label-xs"
            className="text-vesper-text-tertiary bg-vesper-background-primary pl-vesper-1 absolute top-0 right-0 -translate-y-1/2 tabular-nums"
          >
            {max}
          </Typography>
          {slots.map((slot, i) => (
            <span
              key={slot.start}
              aria-hidden
              className="relative flex h-full flex-1 flex-col justify-end"
            >
              {slot.booked > 0 && (
                <span
                  className="rounded-t-vesper-half block"
                  style={{
                    height: `${(slot.booked / max) * 100}%`,
                    background: BOOKED_FILL,
                  }}
                />
              )}
              {slot.seated > 0 && (
                <span
                  className={`block ${slot.booked ? "" : "rounded-t-vesper-half"}`}
                  style={{
                    height: `${(slot.seated / max) * 100}%`,
                    background: PAST_FILL,
                  }}
                />
              )}
              {picked === i && (
                <span className="rounded-vesper-half ring-vesper-border-strong pointer-events-none absolute -inset-x-px -inset-y-vesper-1 ring-2" />
              )}
            </span>
          ))}
          <span
            aria-hidden
            className="pointer-events-none absolute -top-vesper-2 bottom-0 w-[2px]"
            style={{
              left: at(now),
              background: "var(--vesper-color-icon-accent)",
            }}
          />
        </div>
        <div
          className="border-vesper-border-secondary relative h-vesper-6 border-t"
          aria-hidden
        >
          {slots
            .filter((slot) => new Date(slot.start).getMinutes() === 0)
            .map((slot) => (
              <Typography
                key={slot.start}
                as="span"
                variant="label-xs"
                className="text-vesper-text-tertiary top-vesper-2 absolute -translate-x-1/2 whitespace-nowrap tabular-nums"
                style={{ left: at(slot.start) }}
              >
                {hourLabel(slot.start)}
              </Typography>
            ))}
        </div>
        {rush && short > 0 && (
          <div className="relative h-vesper-6" aria-hidden>
            <span
              className="bg-vesper-background-warning-base absolute -top-vesper-6 h-vesper-8 w-[2px]"
              style={{ left: at(rush.end) }}
            />
            <Typography
              as="span"
              variant="label-xs-bold"
              className="text-vesper-text-warning absolute top-vesper-1 whitespace-nowrap"
              style={
                (rush.end - first) / span > 0.6
                  ? { right: `calc(100% - ${at(rush.end)} + 6px)` }
                  : { left: `calc(${at(rush.end)} + 6px)` }
              }
            >
              {plural(short, "party", "parties")} still waiting at{" "}
              {fmtTime(rush.end)}
            </Typography>
          </div>
        )}
      </div>
      <ul
        className="gap-x-vesper-5 gap-y-vesper-2 m-0 flex list-none flex-wrap p-0"
        aria-label="Legend"
      >
        <li className="gap-vesper-2 flex items-center">
          <span
            className="size-[12px] rounded-[2px]"
            style={{ background: PAST_FILL }}
          />
          <Typography
            as="span"
            variant="label-sm"
            className="text-vesper-text-secondary whitespace-nowrap"
          >
            Seated
          </Typography>
        </li>
        <li className="gap-vesper-2 flex items-center">
          <span
            className="size-[12px] rounded-[2px]"
            style={{ background: BOOKED_FILL }}
          />
          <Typography
            as="span"
            variant="label-sm"
            className="text-vesper-text-secondary whitespace-nowrap"
          >
            Booked (no walk-ins)
          </Typography>
        </li>
        <li className="gap-vesper-2 flex items-center">
          <span
            className="h-[12px] w-[2px]"
            style={{ background: "var(--vesper-color-icon-accent)" }}
          />
          <Typography
            as="span"
            variant="label-sm"
            className="text-vesper-text-secondary whitespace-nowrap"
          >
            Now
          </Typography>
        </li>
        {rush && (
          <li className="gap-vesper-2 flex items-center">
            <span className="border-vesper-border-primary size-[12px] rounded-[2px] border" />
            <Typography
              as="span"
              variant="label-sm"
              className="text-vesper-text-secondary whitespace-nowrap"
            >
              Next rush
            </Typography>
          </li>
        )}
      </ul>
    </figure>
  );
}

function TurnTimes({ stats }: { stats: NightStats }) {
  const head = "pb-vesper-2 font-normal";
  return (
    <section aria-labelledby="turns" className="gap-vesper-4 flex flex-col">
      <Typography as="h2" id="turns" variant="heading-sm">
        Turn times
      </Typography>
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th scope="col" className={`${head} pr-vesper-4 text-left`}>
              <Typography
                as="span"
                variant="label-sm"
                className="text-vesper-text-tertiary whitespace-nowrap"
              >
                Party size
              </Typography>
            </th>
            <th scope="col" className={`${head} text-right`}>
              <Typography
                as="span"
                variant="label-sm"
                className="text-vesper-text-tertiary whitespace-nowrap"
              >
                Average
              </Typography>
            </th>
            <th scope="col" className={`${head} pl-vesper-6 w-full text-left`}>
              <Typography
                as="span"
                variant="label-sm"
                className="text-vesper-text-tertiary whitespace-nowrap"
              >
                Against the target
              </Typography>
            </th>
            <th scope="col" className={`${head} pl-vesper-4 text-right`}>
              <Typography
                as="span"
                variant="label-sm"
                className="text-vesper-text-tertiary whitespace-nowrap"
              >
                Parties
              </Typography>
            </th>
          </tr>
        </thead>
        <tbody>
          {stats.turns.map((row) => {
            const over = row.average != null && row.average > row.target;
            return (
              <tr
                key={row.label}
                className="border-vesper-border-tertiary border-t"
              >
                <th
                  scope="row"
                  className="py-vesper-3 pr-vesper-4 text-left font-normal"
                >
                  <Typography
                    as="span"
                    variant="label-md"
                    className="whitespace-nowrap tabular-nums"
                  >
                    {row.label}
                  </Typography>
                </th>
                <td className="py-vesper-3 text-right">
                  <Typography
                    as="span"
                    variant={over ? "label-md-bold" : "label-md"}
                    className={`whitespace-nowrap tabular-nums ${over ? "text-vesper-text-warning" : ""}`}
                  >
                    {row.average != null ? fmtDuration(row.average) : "—"}
                  </Typography>
                </td>
                {/* the rule counts table cells as controls, and can't find the target number nested inside */}
                {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label */}
                <td className="py-vesper-3 pl-vesper-6">
                  <div className="gap-vesper-3 flex items-center">
                    <div className="min-w-vesper-16 flex-1">
                      {row.average != null ? (
                        <Meter
                          value={row.average}
                          target={row.target}
                          max={Math.round(row.target * 1.4)}
                        />
                      ) : (
                        <div className="h-vesper-2 rounded-vesper-1 bg-vesper-tint-neutral-200" />
                      )}
                    </div>
                    <Typography
                      as="span"
                      variant="label-sm"
                      className="text-vesper-text-tertiary w-vesper-8 text-right whitespace-nowrap tabular-nums"
                    >
                      {row.target}
                    </Typography>
                  </div>
                </td>
                <td className="py-vesper-3 pl-vesper-4 text-right">
                  <Typography
                    as="span"
                    variant="label-md"
                    className="text-vesper-text-secondary whitespace-nowrap tabular-nums"
                  >
                    {row.count}
                  </Typography>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <Typography variant="copy-xs" className="text-vesper-text-tertiary">
        From seated to leaving, for parties that have left tonight. The tick and
        the number after each bar are the target, in minutes.
      </Typography>
    </section>
  );
}

/** Who the plan still has waiting when the rush ends, by name and size: "…for Eriksson (10) and Hassan (8)." */
function strandedLine(stranded: Party[], end: number) {
  const named = stranded
    .slice(0, 3)
    .map(
      (party) => `${party.name.split(" ").slice(-1)[0]}\u00a0(${party.size})`,
    );
  const more = stranded.length - named.length;
  const list =
    more > 0
      ? `${named.join(", ")} and ${plural(more, "more party", "more parties")}`
      : named.length > 1
        ? `${named.slice(0, -1).join(", ")} and ${named[named.length - 1]}`
        : named[0];
  return `The plan has no table by ${fmtTime(end)} for ${list}.`;
}

/** Who makes up the parties that need a table before the rush ends, without zero clauses. */
function rushBreakdown(stats: NightStats, waitingReservations: number) {
  const rush = stats.rush;
  if (!rush) return "";
  const walkIns = stats.waitlistCount;
  const bookedBefore = rush.needing - stats.waitingNow;
  const here = [
    walkIns ? plural(walkIns, "walk-in") : "",
    waitingReservations ? plural(waitingReservations, "reservation") : "",
  ].filter(Boolean);
  const parts = [
    here.length ? `${here.join(" and ")} waiting now` : "",
    bookedBefore
      ? `${plural(bookedBefore, "reservation")} due before ${fmtTime(rush.end)}`
      : "",
  ].filter(Boolean);
  return `${parts.join(", and ")}.`;
}

/** The night so far (covers and turn times) and the next rush. */
export function NightView() {
  const { parties, now, views, plan } = useFloor();
  // after the last seating: who has no table, and who's coming back to one held for them
  const waitingNow = waitingQueue(parties);
  const stranded = waitingNow.filter((party) =>
    noTableTonight(party, plan, now),
  ).length;
  const held = waitingNow.filter(
    (party) => party.textedAt != null && !noTableTonight(party, plan, now),
  ).length;
  const stats = nightStats(parties, views, now, plan);
  const reservationsTotal = parties.filter(
    (party) => party.kind === "reservation",
  ).length;
  const noShows = parties.filter((party) => party.status === "noshow").length;
  const lateBookings = parties.filter((party) => lateBy(party, now) > 0);
  const rush = stats.rush;
  const waitingReservations = stats.waitingNow - stats.waitlistCount;
  const date = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(now);

  return (
    <div className="px-vesper-4 py-vesper-6 lg:px-vesper-8 lg:py-vesper-8 mx-auto w-full max-w-[72rem]">
      <header className="gap-vesper-2 flex flex-col">
        <Typography as="h1" variant="heading-lg">
          Tonight
        </Typography>
        <Typography variant="copy-sm" className="text-vesper-text-secondary">
          {`${date}\u00a0· dinner, first seating\u00a05:00, last\u00a09:45\u00a0· ${reservationsTotal}\u00a0reservations`}
        </Typography>
      </header>

      <div className="gap-vesper-10 mt-vesper-8 lg:gap-vesper-12 grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="gap-vesper-10 flex min-w-0 flex-col">
          <section
            aria-labelledby="covers"
            className="gap-vesper-3 flex flex-col"
          >
            <Typography
              as="h2"
              id="covers"
              variant="label-sm"
              className="text-vesper-text-tertiary"
            >
              Covers so far
            </Typography>
            <p className="m-0 whitespace-nowrap tabular-nums">
              <Typography
                as="span"
                variant="display-sm"
                className="text-[clamp(2.75rem,12vw,3.5rem)]"
              >
                {stats.coversSoFar}
              </Typography>
              {"\u00a0"}
              <Typography
                as="span"
                variant="heading-sm"
                className="text-vesper-text-tertiary"
              >
                guests
              </Typography>
            </p>
            <Typography
              variant="copy-sm"
              className="text-vesper-text-secondary"
            >
              {stats.partiesSoFar
                ? `${plural(stats.partiesSoFar, "party", "parties")} seated since 5:00\u00a0· `
                : ""}
              {stats.reservationsToCome
                ? `${plural(stats.coversToCome, "more guest", "more guests")} in ${plural(stats.reservationsToCome, "reservation")}`
                : `No reservations left${noShows ? `\u00a0· ${plural(noShows, "no-show")}` : ""}`}
            </Typography>
            {stats.reservationsHere > 0 && (
              <Typography
                variant="copy-sm"
                className="text-vesper-text-secondary"
              >
                {plural(stats.reservationsHere, "reservation")} here, waiting
                for a table
              </Typography>
            )}
          </section>

          <dl className="gap-vesper-6 m-0 grid grid-cols-2">
            <div className="gap-vesper-2 flex flex-col">
              <Typography
                as="dt"
                variant="label-sm"
                className="text-vesper-text-tertiary"
              >
                Seated now
              </Typography>
              <dd className="gap-vesper-1 m-0 flex flex-col">
                <span className="whitespace-nowrap tabular-nums">
                  <Typography as="span" variant="heading-sm">
                    {stats.seatedGuests}
                  </Typography>
                  {"\u00a0"}
                  <Typography
                    as="span"
                    variant="label-md"
                    className="text-vesper-text-tertiary"
                  >
                    of {stats.seatsNow} seats
                  </Typography>
                </span>
                <Typography
                  variant="copy-xs"
                  className="text-vesper-text-secondary"
                >
                  at {stats.seatedTables} of {TABLES.length} tables
                </Typography>
              </dd>
            </div>
            <div className="gap-vesper-2 flex flex-col">
              <Typography
                as="dt"
                variant="label-sm"
                className="text-vesper-text-tertiary"
              >
                Waiting
              </Typography>
              <dd className="gap-vesper-1 m-0 flex flex-col">
                <span className="whitespace-nowrap tabular-nums">
                  <Typography as="span" variant="heading-sm">
                    {stats.waitingNow}
                  </Typography>
                  {"\u00a0"}
                  <Typography
                    as="span"
                    variant="label-md"
                    className="text-vesper-text-tertiary"
                  >
                    {stats.waitingNow === 1 ? "party" : "parties"}
                  </Typography>
                </span>
                <Typography
                  variant="copy-xs"
                  className="text-vesper-text-secondary"
                >
                  {stats.waitlistCount
                    ? `longest walk-in wait ${fmtDuration(stats.longestWait)}`
                    : "no walk-ins waiting"}
                </Typography>
              </dd>
            </div>
          </dl>

          <div className="hidden lg:block">
            <TurnTimes stats={stats} />
          </div>
        </div>

        <Material
          variant="outlined"
          className="p-vesper-5 lg:p-vesper-6 gap-vesper-6 flex min-w-0 flex-col lg:self-start"
        >
          <section
            aria-labelledby="rush"
            className="gap-vesper-2 flex flex-col"
          >
            <Typography
              as="h2"
              id="rush"
              variant="label-sm"
              className="text-vesper-text-tertiary"
            >
              {rush
                ? `Next rush, ${fmtTime(rush.start)}–${fmtTime(rush.end)}`
                : "Next rush"}
            </Typography>
            {rush ? (
              rush.near ? (
                <>
                  <p className="m-0 tabular-nums">
                    <Typography as="span" variant="heading-sm">
                      {rush.needing} parties need a table · {rush.tablesReady}
                      &nbsp;tables open up
                      {rush.short > 0 ? "" : ` by ${fmtTime(rush.end)}`}
                    </Typography>
                    {rush.short > 0 && (
                      <Typography
                        as="span"
                        variant="heading-sm"
                        className="text-vesper-text-warning"
                      >
                        {" "}
                        ·{" "}
                        {`${rush.short} still waiting at ${fmtTime(rush.end)}`.replaceAll(
                          " ",
                          "\u00a0",
                        )}
                      </Typography>
                    )}
                  </p>
                  {rush.short > 0 && (
                    <Typography
                      variant="copy-sm-bold"
                      className="text-vesper-text-warning"
                    >
                      {strandedLine(rush.stranded, rush.end)}
                    </Typography>
                  )}
                  <Typography
                    variant="copy-sm"
                    className="text-vesper-text-secondary"
                  >
                    {rushBreakdown(stats, waitingReservations)}{" "}
                    {plural(rush.parties, "reservation")} for {rush.covers}{" "}
                    guests arrive between {fmtTime(rush.start)} and{" "}
                    {fmtTime(rush.end)}.
                  </Typography>
                </>
              ) : (
                <Typography
                  as="p"
                  variant="heading-sm"
                  className="tabular-nums"
                >
                  {plural(rush.parties, "reservation")} for {rush.covers} guests
                  arrive between {fmtTime(rush.start)} and {fmtTime(rush.end)}
                </Typography>
              )
            ) : (
              <>
                <Typography as="p" variant="heading-sm">
                  No more bookings due
                </Typography>
                {lateBookings.length > 0 && (
                  <Typography
                    variant="copy-sm-bold"
                    className="text-vesper-text-warning"
                  >
                    {lateBookings
                      .map(
                        (party) =>
                          `${party.name} is ${fmtDuration(lateBy(party, now))} late`,
                      )
                      .join("; ")}
                    .
                  </Typography>
                )}
                {stats.waitingNow > 0 && (
                  <Typography
                    variant="copy-sm"
                    className="text-vesper-text-secondary"
                  >
                    {stranded > 0 && (
                      <Typography
                        as="span"
                        variant="copy-sm-bold"
                        className="text-vesper-text-warning"
                      >
                        {plural(stranded, "party", "parties")} with no table
                      </Typography>
                    )}
                    {[
                      stranded > 0 ? "" : null,
                      held > 0
                        ? `${plural(held, "party", "parties")} coming back to held tables`
                        : null,
                      stats.waitingNow - stranded - held > 0
                        ? `${plural(stats.waitingNow - stranded - held, "party", "parties")} with a table coming up`
                        : null,
                    ]
                      .filter((part) => part != null)
                      .join("\u00a0· ")}
                    .
                  </Typography>
                )}
              </>
            )}
          </section>
          <ArrivalsChart stats={stats} now={now} />
        </Material>

        <div className="lg:hidden">
          <TurnTimes stats={stats} />
        </div>
      </div>
    </div>
  );
}
