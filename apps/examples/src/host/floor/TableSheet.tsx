import { useEffect, useRef } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { CaretRight } from "@tenstorrent/vesper/icons";
import { Sheet } from "@tenstorrent/vesper/sheet";
import { Toggle } from "@tenstorrent/vesper/toggle";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Party } from "../model/types";

import { TABLE_BY_ID } from "../data/floor";
import { partyLeft, seatParty, tableCleared, UndoBar } from "../flows";
import {
  HOLD_MIN,
  LATE_GRACE_MIN,
  STAGES,
  afterLastSeating,
  fits,
  lateBy,
  STAGE_LABEL,
  minutesSince,
  stageOf,
  waitInfo,
  waitingQueue,
  type TablePlan,
  type TableView,
} from "../model/derive";
import {
  fmtDuration,
  fmtTime,
  roomOf,
  seatsOf,
  tablesLabel,
} from "../model/format";
import { useFloor } from "../model/hooks";
import { navigate } from "../model/route";
import { actions } from "../model/store";
import { GroupLabel, NotesLine, PartySize } from "../ui/bits";
import { Meter } from "../ui/Meter";

function PartyLine({
  party,
  detail,
}: {
  party: Party;
  detail: React.ReactNode;
}) {
  return (
    <div className="gap-vesper-3 flex items-center">
      <PartySize size={party.size} />
      <div className="gap-vesper-1 flex min-w-0 flex-col">
        <Typography
          variant="label-lg-bold"
          className="truncate"
          title={party.name}
        >
          {party.name}
        </Typography>
        <Typography variant="copy-xs" className="text-vesper-text-tertiary">
          {detail}
        </Typography>
      </div>
    </div>
  );
}

const kindLine = (party: Party) =>
  party.kind === "reservation" && party.time != null
    ? `Reservation ${fmtTime(party.time)}`
    : `Walk-in${party.arrivedAt != null ? ` · joined ${fmtTime(party.arrivedAt)}` : ""}`;

/** The party the plan keeps this table for next, said the same way on every sheet. */
function NextForTable({
  view,
  plan,
  now,
}: {
  view: TableView;
  plan: TablePlan;
  now: number;
}) {
  const entry = plan.byTable.get(view.table.id);
  const next = entry && entry.party.status !== "seated" ? entry : undefined;
  // mention the other half only when the tables aren't already together
  const partner =
    next && next.tableIds.length > 1
      ? next.tableIds.filter(
          (id) => id !== view.table.id && !view.joined.includes(id),
        )
      : [];
  const late =
    next && next.party.status === "booked" ? lateBy(next.party, now) : 0;
  const when = next && next.at > now ? ` · about ${fmtTime(next.at)}` : "";
  const tooLate = next ? afterLastSeating(next.at, now) : false;
  return (
    <section className="gap-vesper-3 flex flex-col">
      <GroupLabel>Next for this table</GroupLabel>
      {next ? (
        <PartyLine
          party={next.party}
          detail={
            <>
              {next.party.status === "booked" ? (
                <>
                  Reservation {fmtTime(next.party.time ?? now)},{" "}
                  {late ? (
                    <span
                      className={
                        late >= LATE_GRACE_MIN ? "text-vesper-text-warning" : ""
                      }
                    >
                      {fmtDuration(late)} late
                    </span>
                  ) : (
                    "not here yet"
                  )}
                </>
              ) : (
                `${next.party.kind === "reservation" ? "Reservation" : "Walk-in"}, waiting ${fmtDuration(
                  waitInfo(next.party, now).waited,
                )}`
              )}
              {partner.length
                ? ` · pushed together with ${tablesLabel(partner).toLowerCase()}`
                : ""}
              {tooLate ? (
                <span className="text-vesper-text-warning">{`${when}, after the 9:45 last seating`}</span>
              ) : (
                when
              )}
            </>
          }
        />
      ) : (
        <Typography variant="copy-sm" className="text-vesper-text-secondary">
          No one waiting or due soon needs it. It's open for a walk-in.
        </Typography>
      )}
    </section>
  );
}

function Occupied({ view, now }: { view: TableView; now: number }) {
  const party = view.party;
  if (!party || view.target == null) return null;
  const stage = stageOf(party);
  return (
    <section className="gap-vesper-6 flex flex-col">
      <div className="gap-vesper-2 flex flex-col">
        <PartyLine party={party} detail={kindLine(party)} />
        <NotesLine notes={party.notes} />
      </div>
      <div className="gap-vesper-3 flex flex-col">
        <p className="m-0 tabular-nums">
          <Typography
            as="span"
            variant="heading-lg"
            className={view.overBy ? "text-vesper-text-warning" : ""}
          >
            {view.minutes}
          </Typography>
          {"\u00a0"}
          <Typography
            as="span"
            variant="label-lg"
            className="text-vesper-text-tertiary"
          >
            min seated, of a {view.target}-min turn
          </Typography>
        </p>
        <Meter value={view.minutes} target={view.target} />
        <Typography
          variant="copy-sm"
          className={
            view.overBy
              ? "text-vesper-text-warning"
              : "text-vesper-text-secondary"
          }
        >
          {view.overBy ? `${fmtDuration(view.overBy)} over the turn. ` : ""}
          Seated at {fmtTime(party.seatedAt ?? now)}. Should be free around{" "}
          {fmtTime(view.readyAt)}.
        </Typography>
      </div>
      <div className="gap-vesper-2 flex flex-col">
        <Typography
          as="span"
          variant="label-sm"
          className="text-vesper-text-secondary"
        >
          Meal
        </Typography>
        <Toggle
          size="lg"
          aria-label="Meal"
          value={stage}
          onValueChange={(value) => {
            const next = STAGES.find((option) => option === value);
            if (next) actions.setStage(party.id, next);
          }}
          options={STAGES.map((value) => ({ value, text: STAGE_LABEL[value] }))}
        />
      </div>
    </section>
  );
}

function Clearing({ view }: { view: TableView }) {
  const party = view.party;
  if (!party) return null;
  return (
    <section className="gap-vesper-2 flex flex-col">
      {view.minutes > 0 ? (
        <p className="m-0 tabular-nums">
          <Typography
            as="span"
            variant="heading-lg"
            className={view.dirtyOverdue ? "text-vesper-text-warning" : ""}
          >
            {view.minutes}
          </Typography>
          {"\u00a0"}
          <Typography
            as="span"
            variant="label-lg"
            className="text-vesper-text-tertiary"
          >
            min waiting to be cleared
          </Typography>
        </p>
      ) : (
        <Typography as="p" variant="heading-sm">
          Just left
        </Typography>
      )}
      <Typography variant="copy-sm" className="text-vesper-text-secondary">
        {party.name} left at {fmtTime(party.leftAt ?? 0)}.
      </Typography>
    </section>
  );
}

function Held({ view, now }: { view: TableView; now: number }) {
  const party = view.party;
  if (!party) return null;
  const info = waitInfo(party, now);
  return (
    <section className="gap-vesper-2 flex flex-col">
      <PartyLine
        party={party}
        detail={`Texted at ${fmtTime(party.textedAt ?? now)}`}
      />
      <NotesLine notes={party.notes} />
      <Typography
        variant="copy-sm"
        className={
          info.noReply
            ? "text-vesper-text-warning"
            : "text-vesper-text-secondary"
        }
      >
        {info.noReply
          ? `No reply for ${fmtDuration(info.textedFor ?? 0)}. The hold was ${HOLD_MIN} minutes.`
          : `Held for ${fmtDuration(Math.max(0, HOLD_MIN - (info.textedFor ?? 0)))} more.`}
      </Typography>
    </section>
  );
}

function History({
  tableId,
  parties,
  now,
  occupied,
}: {
  tableId: string;
  parties: Party[];
  now: number;
  occupied: boolean;
}) {
  const past = parties
    .filter(
      (party) =>
        party.status === "done" &&
        party.tableIds?.includes(tableId) &&
        party.seatedAt != null,
    )
    .toSorted((a, b) => (b.seatedAt ?? 0) - (a.seatedAt ?? 0));
  return (
    <section className="gap-vesper-3 flex flex-col">
      <GroupLabel>Earlier tonight</GroupLabel>
      {past.length ? (
        <table className="w-full border-collapse">
          <tbody>
            {past.map((party) => (
              <tr
                key={party.id}
                className="border-vesper-border-tertiary border-b last:border-0"
              >
                <td className="py-vesper-2 pr-vesper-3">
                  <Typography
                    as="span"
                    variant="copy-sm"
                    className="text-vesper-text-secondary whitespace-nowrap tabular-nums"
                  >
                    {fmtTime(party.seatedAt ?? now)}–
                    {fmtTime(party.leftAt ?? now)}
                  </Typography>
                </td>
                <th
                  scope="row"
                  className="py-vesper-2 pr-vesper-3 w-full text-left font-normal"
                >
                  <Typography
                    as="span"
                    variant="copy-sm"
                    className="line-clamp-1"
                  >
                    {party.name} · {party.size}
                  </Typography>
                </th>
                <td className="py-vesper-2 text-right">
                  <Typography
                    as="span"
                    variant="copy-sm"
                    className="text-vesper-text-secondary whitespace-nowrap tabular-nums"
                  >
                    {fmtDuration(
                      minutesSince(party.seatedAt ?? now, party.leftAt ?? now),
                    )}
                  </Typography>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <Typography variant="copy-sm" className="text-vesper-text-secondary">
          {occupied
            ? "The party here now is the first tonight."
            : "No one has sat here yet tonight."}
        </Typography>
      )}
    </section>
  );
}

/**
 * On a free table: the waiting parties it fits, in line order. A tap opens their
 * seat panel with this table picked, so the usual preview says who loses what.
 */
function CouldSitHere({
  view,
  plan,
  parties,
  now,
}: {
  view: TableView;
  plan: TablePlan;
  parties: Party[];
  now: number;
}) {
  const entry = plan.byTable.get(view.table.id);
  const unit = {
    id: view.table.id,
    tableIds: [view.table.id],
    seats: view.table.seats,
    join: false,
  };
  const fitting = waitingQueue(parties).filter(
    (party) =>
      fits(unit, party.size) &&
      party.textedAt == null &&
      // the next party is the sheet's own button
      !(entry?.party.id === party.id && entry.at <= now),
  );
  if (!fitting.length) return null;
  const shown = fitting;
  return (
    <section className="gap-vesper-2 flex flex-col" aria-labelledby="could-sit">
      <GroupLabel>
        <span id="could-sit">Seat someone here</span>
      </GroupLabel>
      <ul className="m-0 list-none p-0">
        {shown.map((party) => {
          const info = waitInfo(party, now);
          return (
            <li
              key={party.id}
              className="border-vesper-border-tertiary border-b last:border-0"
            >
              <button
                type="button"
                className="pressable gap-vesper-3 py-vesper-3 rounded-vesper-1 focus-visible:shadow-vesper-focus-ring flex w-full cursor-pointer items-center text-left"
                onClick={() =>
                  navigate({
                    seat: party.id,
                    at: view.table.id,
                    table: undefined,
                  })
                }
              >
                <PartySize size={party.size} />
                <span className="gap-vesper-half flex min-w-0 flex-1 flex-col">
                  <Typography
                    as="span"
                    variant="label-md-bold"
                    className="truncate"
                  >
                    {party.name}
                  </Typography>
                  <Typography
                    as="span"
                    variant="copy-xs"
                    className={
                      info.late
                        ? "text-vesper-text-warning"
                        : "text-vesper-text-tertiary"
                    }
                  >
                    {party.kind === "walkin"
                      ? `Walk-in, waiting ${fmtDuration(info.waited)} of ${fmtDuration(info.quote)}`
                      : info.waited > 0
                        ? `Reservation ${fmtTime(party.time ?? now)}, waiting ${fmtDuration(info.waited)}`
                        : `Reservation ${fmtTime(party.time ?? now)}, here since ${fmtTime(party.arrivedAt ?? now)}`}
                  </Typography>
                </span>
                <CaretRight
                  width={16}
                  height={16}
                  aria-hidden
                  className="text-vesper-icon-tertiary shrink-0"
                />
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

const close = () => navigate({ table: undefined });

/** The sheet's one main action, always at its foot: full width, with at most one secondary. */
function Footer({
  view,
  plan,
  now,
}: {
  view: TableView;
  plan: TablePlan;
  now: number;
}) {
  const party = view.party;
  const entry = plan.byTable.get(view.table.id);
  let primary: { label: string; run: () => void } | null = null;
  let secondary: { label: string; run: () => void } | null = null;
  if (
    party &&
    (view.status === "seated" ||
      view.status === "ordered" ||
      view.status === "dessert")
  )
    primary = { label: "Party left", run: () => partyLeft(party) };
  else if (party && view.status === "clearing")
    primary = { label: "Mark cleared", run: () => tableCleared(party) };
  else if (party && view.status === "held") {
    primary = {
      label: "Seat party",
      run: () => (
        seatParty(party, party.holdTableIds ?? [view.table.id]),
        close()
      ),
    };
    secondary = {
      label: "Release table",
      run: () => actions.releaseHold(party.id),
    };
  } else if (
    view.status === "free" &&
    entry &&
    entry.party.status === "waiting" &&
    entry.at <= now
  ) {
    const next = entry.party;
    primary = {
      label: "Seat party",
      run: () => (seatParty(next, entry.tableIds), close()),
    };
    if (next.kind === "walkin" && next.phone && next.textedAt == null)
      secondary = {
        label: "Text party",
        run: () =>
          navigate({
            text: next.id,
            at: entry.tableIds.join("+"),
            table: undefined,
          }),
      };
  }
  if (!primary) return null;
  return (
    <div className="bg-vesper-background-primary border-vesper-border-tertiary -mx-vesper-6 px-vesper-6 py-vesper-4 gap-vesper-3 sticky bottom-0 mt-auto flex border-t">
      {secondary && (
        <Button
          variant="tertiary"
          size="lg"
          className="flex-1"
          onClick={secondary.run}
        >
          {secondary.label}
        </Button>
      )}
      <Button size="lg" className="flex-1" onClick={primary.run}>
        {primary.label}
      </Button>
    </div>
  );
}

/** Everything about one table: who's there, how long, who's next, and its night so far. */
export function TableSheet({ tableId }: { tableId?: string }) {
  const { parties, now, views, plan } = useFloor();
  const view = tableId ? views.get(tableId) : undefined;
  const table = tableId ? TABLE_BY_ID.get(tableId) : undefined;
  const ids = view ? [view.table.id, ...view.joined] : [];
  const open = Boolean(view && table);
  const occupied = view
    ? ["seated", "ordered", "dessert"].includes(view.status)
    : false;
  // focus the content, not the close button, so that the sheet opens without a ring
  const start = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return undefined;
    const timer = window.setTimeout(() => start.current?.focus(), 60);
    return () => window.clearTimeout(timer);
    // a different table in the open sheet takes the focus again
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
  }, [open, tableId]);
  return (
    <Sheet
      open={open}
      onOpenChange={(next) => !next && navigate({ table: undefined })}
      title={ids.length ? tablesLabel(ids) : "Table"}
      description={
        ids.length ? `${roomOf(ids)} · ${seatsOf(ids)} seats` : "No table"
      }
    >
      {view && (
        <div
          ref={start}
          tabIndex={-1}
          className="gap-vesper-10 flex min-h-full flex-col outline-none"
        >
          <UndoBar className="-mx-vesper-6 -mt-vesper-2 border-b" />
          {view.status === "held" && <Held view={view} now={now} />}
          {view.status === "clearing" && <Clearing view={view} />}
          {occupied && <Occupied view={view} now={now} />}
          {view.status !== "held" && (
            <NextForTable view={view} plan={plan} now={now} />
          )}
          {view.status === "free" && (
            <CouldSitHere view={view} plan={plan} parties={parties} now={now} />
          )}
          <History
            tableId={view.table.id}
            parties={parties}
            now={now}
            occupied={occupied}
          />
          <Footer view={view} plan={plan} now={now} />
        </div>
      )}
    </Sheet>
  );
}
