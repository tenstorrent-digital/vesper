import { Button } from "@tenstorrent/vesper/button";
import { Add, CaretRight } from "@tenstorrent/vesper/icons";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Party } from "../model/types";

import { seatParty } from "../flows";
import {
  lateBy,
  nightStats,
  noTableTonight,
  sizeClass,
  slipOf,
  serviceTime,
  waitingQueue,
  MIN,
  SERVICE,
  SIZE_CLASSES,
  type TablePlan,
  type TableView,
} from "../model/derive";
import { fmtTime } from "../model/format";
import { useFloor } from "../model/hooks";
import { hrefFor, navigate, useRoute } from "../model/route";
import { actions } from "../model/store";
import { GroupLabel } from "../ui/bits";
import { EarlierRow, ReservationRow, WaitingRow } from "./rows";

/** The answer to "how long for four?": the wait now for each kind of party. */
export function QuoteBoard({
  plan,
  views,
  now,
  waiting,
}: {
  plan: TablePlan;
  views: Map<string, TableView>;
  now: number;
  waiting: number;
}) {
  if (now > serviceTime(now, SERVICE.lastSeating))
    return (
      <section
        aria-labelledby="wait-now"
        className="gap-vesper-2 flex flex-col"
      >
        <GroupLabel as="h2">
          <span id="wait-now">Wait now</span>
        </GroupLabel>
        <Typography variant="label-lg">
          Last seating was 9:45{waiting ? ` · ${waiting} still waiting` : ""}
        </Typography>
      </section>
    );
  const rows = SIZE_CLASSES.map(({ cls, label, example }) => ({
    cls,
    label,
    example,
    quote: plan.quotes.get(cls),
  }));
  // parties already in line with no table before the last seating, by size
  const stuck = (cls: number) =>
    plan.order.filter(
      (party) =>
        sizeClass(party.size) === cls && noTableTonight(party, plan, now),
    ).length;
  // when a wait is very long, say why and what's still possible (at most two lines)
  const reasons = rows
    .filter(
      (row) => row.quote && (!row.quote.tonight || row.quote.minutes >= 90),
    )
    .slice(0, 2)
    .map((row) => {
      const quote = row.quote;
      const free = [...views.values()]
        .filter(
          (view) =>
            view.status === "free" &&
            view.table.seats >= row.example &&
            !plan.byTable.has(view.table.id),
        )
        .toSorted((a, b) => a.table.seats - b.table.seats)[0];
      const ahead = quote?.ahead ?? 0;
      const without = stuck(row.cls);
      const newParty = quote?.tonight
        ? `next table for a new party about ${fmtTime(quote.at)}`
        : "none for a new party before the 9:45 last seating";
      const said =
        without && without === ahead && !quote?.tonight
          ? `no table before 9:45 for the ${ahead} ahead or a new party`
          : without
            ? `${ahead} ahead, ${without === ahead ? "all" : without} with no table before 9:45; ${
                quote?.tonight ? newParty : "none for a new party"
              }`
            : ahead
              ? `${ahead} ahead; ${newParty}`
              : quote?.tonight
                ? `next table about ${fmtTime(quote.at)}`
                : "nothing before the 9:45 last seating";
      return `${row.label}: ${said}${free ? ` · table ${free.table.id} (${free.table.seats} seats) is free now` : ""}`;
    });
  return (
    <section aria-labelledby="wait-now" className="gap-vesper-3 flex flex-col">
      <GroupLabel as="h2">
        <span id="wait-now">Wait now, by party size</span>
      </GroupLabel>
      <dl className="gap-vesper-2 m-0 grid grid-cols-4">
        {rows.map(({ cls, label, quote }) => (
          <div key={cls} className="gap-vesper-2 flex flex-col">
            <Typography
              as="dt"
              variant="label-sm"
              className="text-vesper-text-tertiary tabular-nums"
            >
              {label}
            </Typography>
            <dd
              className="m-0 flex h-vesper-8 items-end whitespace-nowrap tabular-nums"
              title={
                quote?.tonight
                  ? `Next table around ${fmtTime(quote.at)}`
                  : "No table before the last seating"
              }
            >
              {!quote?.tonight ? (
                <Typography
                  as="span"
                  variant="label-md"
                  className="text-vesper-text-secondary pb-vesper-1"
                >
                  Not tonight
                </Typography>
              ) : quote.minutes ? (
                <span>
                  <Typography as="span" variant="heading-md">
                    {quote.minutes}
                  </Typography>
                  {"\u00a0"}
                  <Typography
                    as="span"
                    variant="label-md"
                    className="text-vesper-text-tertiary"
                  >
                    min
                  </Typography>
                </span>
              ) : (
                <Typography as="span" variant="heading-md">
                  Now
                </Typography>
              )}
            </dd>
          </div>
        ))}
      </dl>
      {reasons.map((reason) => (
        <Typography
          key={reason}
          variant="copy-xs"
          className="text-vesper-text-tertiary -mt-vesper-1 text-pretty"
        >
          {reason}
        </Typography>
      ))}
    </section>
  );
}

/** The next rush in one line, where the host quotes, led by what it costs. The details are on Tonight. */
function RushLine({
  parties,
  views,
  now,
  plan,
}: {
  parties: Party[];
  views: Map<string, TableView>;
  now: number;
  plan: TablePlan;
}) {
  const stats = nightStats(parties, views, now, plan);
  const rush = stats.rush;
  let lead: string | null = null;
  let rest = "";
  if (now > serviceTime(now, SERVICE.lastSeating)) return null;
  if (rush?.short) {
    lead = `${rush.short} ${rush.short === 1 ? "party" : "parties"} still waiting at ${fmtTime(rush.end)}`;
    rest = `${rush.needing} to seat · ${rush.tablesReady} tables open up by then`;
  } else if (rush && stats.waitingNow > rush.parties) {
    lead = `${stats.waitingNow} waiting now`;
    rest = `Rush ${fmtTime(rush.start)}–${fmtTime(rush.end)} · ${rush.covers} booked guests`;
  } else if (rush) {
    rest = `Rush ${fmtTime(rush.start)}–${fmtTime(rush.end)} · ${rush.covers} booked guests`;
  }
  if (!lead && !rest) return null;
  return (
    <Typography
      as="a"
      variant="copy-sm"
      href={hrefFor({ view: "night" })}
      onClick={(event: React.MouseEvent) => {
        event.preventDefault();
        navigate({
          view: "night",
          explicit: true,
          seat: undefined,
          at: undefined,
        });
      }}
      className="text-vesper-text-secondary rounded-vesper-1 focus-visible:shadow-vesper-focus-ring gap-vesper-2 -my-vesper-2 py-vesper-2 flex items-center justify-between no-underline"
    >
      <span className="flex flex-col">
        {lead && (
          <Typography
            as="span"
            variant="copy-sm-bold"
            className={
              rush?.short
                ? "text-vesper-text-warning"
                : "text-vesper-text-primary"
            }
          >
            {lead}
          </Typography>
        )}
        <span>{rest}</span>
      </span>
      <CaretRight
        width={16}
        height={16}
        aria-hidden
        className="text-vesper-icon-tertiary shrink-0"
      />
    </Typography>
  );
}

/** Reservations due in the next half hour that haven't arrived, the late ones first. */
function DueNext({
  parties,
  now,
  plan,
  views,
}: {
  parties: Party[];
  now: number;
  plan: TablePlan;
  views: Map<string, TableView>;
}) {
  const route = useRoute();
  const due = parties
    .filter(
      (party) =>
        party.status === "booked" && (party.time ?? 0) <= now + 30 * MIN,
    )
    .toSorted(
      (a, b) =>
        lateBy(b, now) - lateBy(a, now) || (a.time ?? 0) - (b.time ?? 0),
    );
  if (!due.length) return null;
  return (
    <section aria-labelledby="due-next" className="pt-vesper-6">
      <GroupLabel as="h2" className="px-vesper-5 pb-vesper-2">
        <span id="due-next">Due next · {due.length}</span>
      </GroupLabel>
      <ul className="m-0 list-none p-0">
        {due.map((party) => (
          <ReservationRow
            key={party.id}
            party={party}
            now={now}
            noTable={noTableTonight(party, plan, now)}
            slipping={slipOf(party, plan, views, now)}
            selected={route.seat === party.id}
            onOpen={() => navigate({ seat: party.id, at: undefined })}
            onArrived={() => actions.arrived(party.id)}
          />
        ))}
      </ul>
    </section>
  );
}

/** Everyone waiting for a table, in the order they'll be seated, with the quote board on top. */
export function WaitingPanel() {
  const { parties, now, views, ready, plan } = useFloor();
  const route = useRoute();
  const rows = waitingQueue(parties);
  return (
    <div className="pb-vesper-6 flex flex-col">
      <div className="gap-vesper-4 px-vesper-5 pt-vesper-5 pb-vesper-5 border-vesper-border-tertiary flex flex-col border-b">
        <QuoteBoard plan={plan} views={views} now={now} waiting={rows.length} />
        <RushLine parties={parties} views={views} now={now} plan={plan} />
        {now <= serviceTime(now, SERVICE.lastSeating) && (
          <Button
            size="lg"
            className="w-full"
            iconLeft={<Add />}
            onClick={() => navigate({ add: true })}
          >
            Add walk-in
          </Button>
        )}
      </div>
      {rows.length ? (
        <ul aria-label="Waiting, in order" className="m-0 list-none p-0">
          {rows.map((party) => {
            const tables = ready.get(party.id);
            return (
              <WaitingRow
                key={party.id}
                party={party}
                now={now}
                ready={tables}
                noTable={noTableTonight(party, plan, now)}
                slipping={slipOf(party, plan, views, now)}
                selected={route.seat === party.id}
                onOpen={() => navigate({ seat: party.id, at: undefined })}
                onText={
                  party.phone && tables
                    ? () => navigate({ text: party.id, at: tables.join("+") })
                    : undefined
                }
                onSeat={tables ? () => seatParty(party, tables) : undefined}
              />
            );
          })}
        </ul>
      ) : (
        <div className="px-vesper-5 pt-vesper-8 flex flex-col">
          <Typography as="h3" variant="heading-xs">
            No one's waiting
          </Typography>
        </div>
      )}
      <DueNext parties={parties} now={now} plan={plan} views={views} />
    </div>
  );
}

const open = (party: Party) => navigate({ seat: party.id, at: undefined });

/** Tonight's reservations still to come, and the ones already seated or missed. */
export function ReservationsPanel() {
  const { parties, now, plan, views } = useFloor();
  const route = useRoute();
  const reservations = parties
    .filter((party) => party.kind === "reservation")
    .toSorted((a, b) => (a.time ?? 0) - (b.time ?? 0));
  const upcoming = reservations.filter((party) => party.status === "booked");
  const earlier = reservations
    .filter((party) =>
      ["seated", "done", "noshow", "left"].includes(party.status),
    )
    .toReversed();

  if (!reservations.length)
    return (
      <div className="gap-vesper-2 px-vesper-5 py-vesper-10 flex flex-col">
        <Typography as="h3" variant="heading-xs">
          No reservations tonight
        </Typography>
        <Typography variant="copy-sm" className="text-vesper-text-secondary">
          Bookings for tonight show here by time, with their party size and
          notes.
        </Typography>
      </div>
    );

  return (
    <div className="pb-vesper-6 flex flex-col">
      <section aria-labelledby="res-upcoming">
        <GroupLabel as="h2" className="px-vesper-5 pt-vesper-5 pb-vesper-2">
          <span id="res-upcoming">Still to come · {upcoming.length}</span>
        </GroupLabel>
        {upcoming.length ? (
          <ul className="m-0 list-none p-0">
            {upcoming.map((party) => (
              <ReservationRow
                key={party.id}
                party={party}
                now={now}
                noTable={noTableTonight(party, plan, now)}
                slipping={slipOf(party, plan, views, now)}
                selected={route.seat === party.id}
                onOpen={() => open(party)}
                onArrived={() => actions.arrived(party.id)}
              />
            ))}
          </ul>
        ) : (
          <Typography
            variant="copy-sm"
            className="text-vesper-text-secondary px-vesper-5 py-vesper-3"
          >
            All {reservations.length} reservations are in.
          </Typography>
        )}
      </section>
      {earlier.length > 0 && (
        <section aria-labelledby="res-earlier" className="pt-vesper-5">
          <div className="pl-vesper-5 pr-vesper-3 flex items-center justify-between">
            <GroupLabel as="h2">
              <span id="res-earlier">Earlier tonight · {earlier.length}</span>
            </GroupLabel>
            <Button
              size="md"
              variant="ghost"
              aria-expanded={route.earlier}
              onClick={() => navigate({ earlier: !route.earlier })}
            >
              {route.earlier ? "Hide" : "Show"}
            </Button>
          </div>
          {route.earlier && (
            <ul className="m-0 list-none p-0">
              {earlier.map((party) => (
                <EarlierRow key={party.id} party={party} now={now} />
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
