import { useState } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Choicebox } from "@tenstorrent/vesper/choicebox";
import { IconButton } from "@tenstorrent/vesper/icon-button";
import { ArrowLeft } from "@tenstorrent/vesper/icons";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Party } from "../model/types";

import { markNoShow, removeFromWaitlist, seatParty } from "../flows";
import {
  MIN,
  keptFor,
  lateBy,
  noTableTonight,
  noTableWords,
  PROTECT_MIN,
  freeTableFits,
  seatCandidates,
  slipOf,
  seatEffect,
  turnTarget,
  waitInfo,
  type Candidate,
  type TablePlan,
  type TableView,
} from "../model/derive";
import {
  firstName,
  fmtDuration,
  fmtTime,
  roomOf,
  tablesLabel,
  tablesShort,
} from "../model/format";
import { useFloor, useView } from "../model/hooks";
import { navigate } from "../model/route";
import { actions } from "../model/store";
import { GroupLabel, NotesLine, PartySize } from "../ui/bits";

const surname = (party: Party) => party.name.split(" ").slice(-1)[0];

/** The party's own table in the plan, when it's free right now and they're the next party the plan seats there. */
function ownFreeTable(party: Party, available: Candidate[], plan: TablePlan) {
  const own = plan.byParty.get(party.id);
  if (
    !own ||
    !own.tableIds.every((id) => plan.byTable.get(id)?.party.id === party.id)
  )
    return undefined;
  return available.find(
    (candidate) => candidate.tableIds.join("+") === own.tableIds.join("+"),
  );
}

/** The candidate selected in the panel: the one in the URL, or else the party's own free table (or none). */
export function selectedCandidate(
  party: Party,
  available: Candidate[],
  plan: TablePlan,
  at?: string,
) {
  if (at) return available.find((candidate) => candidate.id === at);
  return ownFreeTable(party, available, plan);
}

function Facts({
  party,
  now,
  plan,
  views,
}: {
  party: Party;
  now: number;
  plan: TablePlan;
  views: Map<string, TableView>;
}) {
  const info = waitInfo(party, now);
  const slip = slipOf(party, plan, views, now);
  // the plan has them later than they were told: its own line, so it never splits
  const slipped = slip && (
    <span className="text-vesper-text-warning block">
      The plan seats them{" "}
      {`${fmtDuration(slip.minutes)} ${slip.phrase}`.replaceAll(" ", "\u00a0")}
    </span>
  );
  if (party.kind === "walkin")
    return (
      <Typography
        variant="copy-sm"
        className={
          info.late ? "text-vesper-text-warning" : "text-vesper-text-secondary"
        }
      >
        Walk-in · waiting {fmtDuration(info.waited)}, quoted{" "}
        {fmtDuration(info.quote)}
        {slipped}
      </Typography>
    );
  const booked = `Booked ${fmtTime(party.time ?? now)}`;
  if (party.status === "booked") {
    const late = lateBy(party, now);
    return (
      <Typography variant="copy-sm" className="text-vesper-text-secondary">
        {booked} ·{" "}
        {late ? (
          <span className={late >= 10 ? "text-vesper-text-warning" : ""}>
            {fmtDuration(late)} late, not here yet
          </span>
        ) : (
          "not here yet"
        )}
        {slipped}
      </Typography>
    );
  }
  return (
    <Typography variant="copy-sm" className="text-vesper-text-secondary">
      {booked} · here since {fmtTime(party.arrivedAt ?? now)}
      {info.waited > 0 && (
        <span className={info.late ? "text-vesper-text-warning" : ""}>
          {" "}
          · {waitedLabel(party, now)}
        </span>
      )}
      {slipped}
    </Typography>
  );
}

/** "waiting 30 min" since they arrived, or "40 min past the booking" when they came early. */
function waitedLabel(party: Party, now: number) {
  const { waited } = waitInfo(party, now);
  return (party.arrivedAt ?? now) > (party.time ?? now)
    ? `waiting ${fmtDuration(waited)}`
    : `${fmtDuration(waited)} past the booking`;
}

/** who a table is kept for: "Ferreira (ahead; with table 11, about 8:10)", without a time the row already shows */
const names = (
  list: { party: Party; ahead: boolean; tableIds: string[]; at: number }[],
  candidate: Candidate,
  shownAt?: number,
) =>
  list
    .map((other) => {
      const partner = other.tableIds.filter(
        (id) => !candidate.tableIds.includes(id),
      );
      const details = [
        ...(other.ahead ? ["ahead"] : []),
        ...(partner.length
          ? [
              `with ${tablesLabel(partner).toLowerCase()}${other.at === shownAt ? "" : `, about ${fmtTime(other.at)}`}`,
            ]
          : []),
      ];
      return `${other.party.name}${details.length ? ` (${details.join("; ")})` : ""}`;
    })
    .join(" and ");

const option = (candidate: Candidate, extra?: string, withRoom = true) => ({
  value: candidate.id,
  label: tablesLabel(candidate.tableIds),
  description: [
    `${candidate.seats} seats`,
    ...(withRoom ? [roomOf(candidate.tableIds)] : []),
    ...(candidate.join ? ["pushed together"] : []),
    ...(extra ? [extra] : []),
  ].join(" · "),
});

const pick = (value: string) => navigate({ at: value });

/** The panel for seating one party. It lists their own table when it's free and the other tables that fit, then what frees up soon. */
export function SeatPanel({ partyId, at }: { partyId: string; at?: string }) {
  const { parties, now, views, plan } = useFloor();
  const view = useView();
  const [allSoon, setAllSoon] = useState(false);
  const party = parties.find((candidate) => candidate.id === partyId);
  // go back to the list the party came from, on a phone too
  const back = () =>
    navigate({ seat: undefined, at: undefined, view, explicit: true });

  if (!party || (party.status !== "waiting" && party.status !== "booked")) {
    return (
      <div className="gap-vesper-4 p-vesper-5 flex flex-col items-start">
        <Typography as="h2" variant="heading-sm">
          {party ? `${party.name} isn't waiting` : "Party not found"}
        </Typography>
        <Button variant="tertiary" onClick={back}>
          Back to the list
        </Button>
      </div>
    );
  }

  const { available, soonAll } = seatCandidates(party, views, now);
  const soon = allSoon ? soonAll : soonAll.slice(0, 4);
  const own = ownFreeTable(party, available, plan);
  const ownNext = plan.byParty.get(party.id);
  const noTable = noTableTonight(party, plan, now);
  // a booking more than 15 minutes out, with a table that fits free now: its planned table is a placeholder
  const placeholder =
    party.status === "booked" &&
    (party.time ?? 0) > now + PROTECT_MIN * MIN &&
    freeTableFits(party, plan, views);
  const selected = selectedCandidate(party, available, plan, at);
  const kept = (candidate: Candidate) =>
    keptFor(party, candidate.tableIds, plan, now);
  const open = available.filter(
    (candidate) => candidate !== own && kept(candidate).length === 0,
  );
  const others = available.filter(
    (candidate) => candidate !== own && kept(candidate).length > 0,
  );
  const until = now + turnTarget(party.size) * MIN;
  const effect = selected
    ? seatEffect(party, selected.tableIds, parties, now, plan)
    : null;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="gap-vesper-2 px-vesper-3 py-vesper-2 border-vesper-border-tertiary flex items-center border-b">
        <IconButton
          variant="ghost"
          size="md"
          icon={<ArrowLeft />}
          aria-label="Back to the list"
          onClick={back}
        />
        <Typography
          as="h2"
          variant="heading-sm"
          className="min-w-0 truncate"
          title={`Seat ${party.name}`}
        >
          Seat {party.name}
        </Typography>
      </div>

      <div className="gap-vesper-8 px-vesper-5 py-vesper-5 flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="gap-vesper-3 flex items-start">
          <PartySize size={party.size} />
          <div className="gap-vesper-2 flex min-w-0 flex-col">
            <Facts party={party} now={now} plan={plan} views={views} />
            <NotesLine notes={party.notes} />
            {party.phone && (
              <Typography
                variant="copy-xs"
                className="text-vesper-text-tertiary tabular-nums"
              >
                {party.phone}
              </Typography>
            )}
            {(party.status === "waiting" || party.status === "booked") && (
              <div className="gap-vesper-2 pt-vesper-1 flex flex-wrap">
                {party.kind === "reservation" && party.status === "booked" && (
                  <Button
                    variant="tertiary"
                    size="md"
                    onClick={() => actions.arrived(party.id)}
                  >
                    Mark arrived
                  </Button>
                )}
                {party.kind === "reservation" &&
                  party.status === "booked" &&
                  lateBy(party, now) > 0 && (
                    <Button
                      variant="tertiary"
                      size="md"
                      onClick={() => {
                        markNoShow(party);
                        back();
                      }}
                    >
                      Mark no-show
                    </Button>
                  )}
                {party.textedAt != null && (
                  <Button
                    variant="tertiary"
                    size="md"
                    onClick={() => actions.releaseHold(party.id)}
                  >
                    Release table
                  </Button>
                )}
                {party.status === "waiting" && (
                  <Button
                    variant="tertiary"
                    size="md"
                    onClick={() => {
                      removeFromWaitlist(party);
                      back();
                    }}
                  >
                    Remove from list
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>

        {own ? (
          <section
            className="gap-vesper-3 flex flex-col"
            aria-labelledby="their-table"
          >
            <GroupLabel as="h3">
              <span id="their-table">Their table, free now</span>
            </GroupLabel>
            <Choicebox
              name="table"
              aria-labelledby="their-table"
              value={selected?.id === own.id ? own.id : ""}
              onChange={pick}
              options={[option(own, "next in the plan")]}
            />
          </section>
        ) : noTable ? (
          <div className="gap-vesper-1 flex flex-col">
            <Typography
              as="p"
              variant="label-md-bold"
              className="text-vesper-text-warning m-0"
            >
              {noTableWords(now)}
            </Typography>
            <Typography
              as="p"
              variant="copy-sm"
              className="text-vesper-text-secondary m-0"
            >
              {ownNext
                ? `Next for ${firstName(party)}: ${tablesLabel(ownNext.tableIds).toLowerCase()}, about ${fmtTime(ownNext.at)}`
                : `No table that seats ${party.size} comes up in the plan tonight`}
            </Typography>
          </div>
        ) : (
          !placeholder && (
            <Typography as="p" variant="label-md-bold" className="m-0">
              {ownNext
                ? `Next for ${firstName(party)}: ${tablesLabel(ownNext.tableIds).toLowerCase()}, about ${fmtTime(ownNext.at)}`
                : `No table that seats ${party.size} comes up in the plan tonight`}
            </Typography>
          )
        )}

        {open.length > 0 && (
          <section
            className="gap-vesper-3 flex flex-col"
            aria-labelledby="open-now"
          >
            <GroupLabel as="h3">
              <span id="open-now">Open now</span>
            </GroupLabel>
            <Choicebox
              name="table"
              aria-labelledby="open-now"
              value={
                open.some((candidate) => candidate.id === selected?.id)
                  ? (selected?.id ?? "")
                  : ""
              }
              onChange={pick}
              options={open.map((candidate) =>
                option(
                  candidate,
                  candidate.emptySeats
                    ? `${candidate.emptySeats} empty`
                    : undefined,
                ),
              )}
            />
          </section>
        )}

        {others.length > 0 && (
          <section
            className="gap-vesper-3 flex flex-col"
            aria-labelledby="kept-others"
          >
            <GroupLabel as="h3">
              <span id="kept-others">Kept for others</span>
            </GroupLabel>
            <Choicebox
              name="table"
              aria-labelledby="kept-others"
              value={
                others.some((candidate) => candidate.id === selected?.id)
                  ? (selected?.id ?? "")
                  : ""
              }
              onChange={pick}
              options={others.map((candidate) =>
                option(
                  candidate,
                  `for ${names(kept(candidate), candidate)}`,
                  false,
                ),
              )}
            />
          </section>
        )}

        {soon.length > 0 && (
          <section
            className="gap-vesper-2 flex flex-col"
            aria-labelledby="free-soon"
          >
            <GroupLabel as="h3">
              <span id="free-soon">Free soon</span>
            </GroupLabel>
            <ul className="m-0 list-none p-0">
              {soon.map((candidate) => {
                const forWhom = kept(candidate);
                return (
                  <li
                    key={candidate.id}
                    className="border-vesper-border-tertiary gap-vesper-1 py-vesper-3 flex flex-col border-b last:border-0"
                  >
                    <div className="gap-vesper-3 flex items-center">
                      <Typography
                        variant="label-md"
                        className="min-w-0 flex-1 truncate"
                      >
                        {tablesLabel(candidate.tableIds)} · {candidate.seats}{" "}
                        seats · {roomOf(candidate.tableIds)}
                      </Typography>
                      <Typography
                        variant="label-md-bold"
                        className="shrink-0 tabular-nums"
                      >
                        {fmtTime(candidate.readyAt)}
                      </Typography>
                    </div>
                    {forWhom.length > 0 && (
                      <Typography
                        variant="copy-xs"
                        className="text-vesper-text-tertiary"
                      >
                        Kept for {names(forWhom, candidate, candidate.readyAt)}
                      </Typography>
                    )}
                  </li>
                );
              })}
            </ul>
            {soonAll.length > soon.length && (
              <TextButton
                size="md"
                className="min-h-vesper-10 self-start"
                onClick={() => setAllSoon(true)}
              >
                {`${soonAll.length - soon.length} more by ${fmtTime(soonAll[soonAll.length - 1].readyAt)}`}
              </TextButton>
            )}
          </section>
        )}
      </div>

      <div className="border-vesper-border-tertiary gap-vesper-3 px-vesper-5 pt-vesper-4 pb-vesper-5 bg-vesper-background-primary flex flex-col border-t">
        {selected && (
          <div className="gap-vesper-1 flex flex-col">
            {effect?.bumped.map(({ party: other, ahead, lost, nextAt }) => {
              const info = waitInfo(other, now);
              const past =
                other.kind === "walkin" && info.overBy > 0
                  ? ` (${fmtDuration(info.overBy)} past the quote)`
                  : other.kind === "reservation" && info.late
                    ? ` (${waitedLabel(other, now)})`
                    : "";
              return (
                <Typography
                  key={other.id}
                  variant="copy-sm-bold"
                  className={
                    ahead || past
                      ? "text-vesper-text-warning"
                      : "text-vesper-text-primary"
                  }
                >
                  {other.name}
                  {past}
                  {ahead ? ", ahead in line," : ""} loses{" "}
                  {tablesLabel(lost).toLowerCase()}
                  {nextAt
                    ? `; ${surname(other)}'s next table is about ${fmtTime(nextAt)}.`
                    : "; no table before the last seating."}
                </Typography>
              );
            })}
            <Typography
              variant="copy-sm"
              className="text-vesper-text-secondary"
            >
              {party.name}, {party.size} at{" "}
              {tablesLabel(selected.tableIds).toLowerCase()} until about{" "}
              {fmtTime(until)}.
            </Typography>
            {effect && effect.quotes.length > 0 && (
              <Typography
                variant="copy-sm"
                className="text-vesper-text-secondary"
              >
                {effect.quotes
                  .map(
                    (row) =>
                      `The wait for ${row.label} goes from ${row.before} to ${row.after}`,
                  )
                  .join("; ")}
                .
              </Typography>
            )}
          </div>
        )}
        <div className="gap-vesper-3 flex">
          {party.kind === "walkin" &&
            party.textedAt == null &&
            selected &&
            party.phone && (
              <Button
                variant="tertiary"
                size="lg"
                className="flex-1"
                onClick={() => navigate({ text: party.id, at: selected.id })}
              >
                Text party
              </Button>
            )}
          <Button
            size="lg"
            className="flex-1"
            disabled={!selected}
            onClick={() => {
              if (!selected) return;
              seatParty(party, selected.tableIds);
              back();
            }}
          >
            {selected
              ? `Seat at ${tablesShort(selected.tableIds)}`
              : "Pick a table"}
          </Button>
        </div>
      </div>
    </div>
  );
}
