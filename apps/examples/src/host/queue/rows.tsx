import { Button } from "@tenstorrent/vesper/button";
import { CaretRight } from "@tenstorrent/vesper/icons";
import { Typography } from "@tenstorrent/vesper/typography";

import type { Party } from "../model/types";

import {
  HOLD_MIN,
  lateBy,
  LATE_GRACE_MIN,
  noTableWords,
  waitInfo,
  type Slip,
} from "../model/derive";
import { fmtDuration, fmtTime, tablesLabel } from "../model/format";
import { NotesLine, PartySize } from "../ui/bits";

/** The plan has them later than they were told: when, then by how much on its own line (it never splits). */
export function SlipLine({
  slip,
  compact = false,
}: {
  slip: Slip;
  compact?: boolean;
}) {
  return (
    <>
      {compact
        ? tablesLabel(slip.tableIds)
        : `Next: ${tablesLabel(slip.tableIds).toLowerCase()}`}
      , {`about ${fmtTime(slip.at)}`.replace(" ", "\u00a0")}
      <span className="text-vesper-text-warning block">
        {`${fmtDuration(slip.minutes)} ${slip.phrase}`.replaceAll(
          " ",
          "\u00a0",
        )}
      </span>
    </>
  );
}

/** One line of status under a party's name. */
function StatusLine({
  children,
  tone,
}: {
  children: React.ReactNode;
  tone?: "warning" | "strong";
}) {
  return (
    <Typography
      variant={tone ? "copy-sm-bold" : "copy-sm"}
      className={
        tone === "warning"
          ? "text-vesper-text-warning"
          : tone === "strong"
            ? "text-vesper-text-primary"
            : "text-vesper-text-secondary"
      }
    >
      {children}
    </Typography>
  );
}

interface WaitingRowProps {
  party: Party;
  now: number;
  /** the free table this party could take right now */
  ready?: string[];
  /** no table comes up for them before the last seating */
  noTable?: boolean;
  /** the table the plan has for them, when it's later than they were told */
  slipping?: Slip;
  selected?: boolean;
  onOpen: () => void;
  onText?: () => void;
  onSeat?: () => void;
}

/**
 * Anyone waiting for a table, walk-in or reservation, in one layout: who, how
 * many, how long they've waited against their quote or booking, and the table
 * that's ready for them.
 */
export function WaitingRow({
  party,
  now,
  ready,
  noTable,
  slipping,
  selected,
  onOpen,
  onText,
  onSeat,
}: WaitingRowProps) {
  const info = waitInfo(party, now);
  const texted = party.textedAt != null;
  const holdLeft = HOLD_MIN - (info.textedFor ?? 0);
  let status: React.ReactNode = null;
  let action: { label: string; run: () => void } | null = null;
  if (texted) {
    status = info.noReply ? (
      <StatusLine tone="warning">
        No reply · texted {fmtDuration(info.textedFor ?? 0)} ago
      </StatusLine>
    ) : (
      <StatusLine>
        {tablesLabel(party.holdTableIds ?? [])} held · {fmtDuration(holdLeft)}{" "}
        left
      </StatusLine>
    );
    if (onSeat) action = { label: "Seat", run: onSeat };
  } else if (ready) {
    status = (
      <StatusLine tone="strong">{tablesLabel(ready)} is free</StatusLine>
    );
    if (party.kind === "walkin" && onText)
      action = { label: "Text", run: onText };
    if (party.kind === "reservation" && onSeat)
      action = { label: "Seat", run: onSeat };
  } else if (noTable) {
    status = <StatusLine tone="warning">{noTableWords(now)}</StatusLine>;
  } else if (slipping) {
    status = (
      <StatusLine>
        <SlipLine slip={slipping} />
      </StatusLine>
    );
  }
  return (
    <li
      className="row border-vesper-border-tertiary gap-vesper-3 px-vesper-5 py-vesper-4 flex border-b"
      aria-current={selected || undefined}
    >
      <PartySize size={party.size} />
      <div className="gap-vesper-2 flex min-w-0 flex-1 flex-col">
        <button type="button" className="row-link" onClick={onOpen}>
          <Typography
            as="span"
            variant="copy-md-bold"
            className="line-clamp-2"
            title={party.name}
          >
            {party.name}
          </Typography>
        </button>
        {status}
        <NotesLine notes={party.notes} />
      </div>
      <div className="gap-vesper-2 flex shrink-0 flex-col items-end text-right">
        <Typography
          variant="label-lg"
          className={`whitespace-nowrap tabular-nums ${info.late ? "text-vesper-text-warning" : ""}`}
        >
          {fmtDuration(info.waited)}
        </Typography>
        <Typography
          variant="label-sm"
          className="text-vesper-text-tertiary whitespace-nowrap tabular-nums"
        >
          {party.kind === "walkin"
            ? `quoted ${fmtDuration(info.quote)}`
            : `booked ${fmtTime(party.time ?? now)}`}
        </Typography>
        {action && (
          <Button
            size="md"
            variant="subtle"
            className="row-lift mt-vesper-1"
            onClick={action.run}
          >
            {action.label}
          </Button>
        )}
      </div>
    </li>
  );
}

/** A row for a reservation that hasn't arrived, with its time, the party and whether it's due or late, plus "Arrived" when it's time. */
export function ReservationRow({
  party,
  now,
  noTable,
  slipping,
  selected,
  onOpen,
  onArrived,
}: {
  party: Party;
  now: number;
  /** no table comes up for them before the last seating */
  noTable?: boolean;
  /** the table the plan has for them, when it's well after their booking */
  slipping?: Slip;
  selected?: boolean;
  onOpen: () => void;
  onArrived?: () => void;
}) {
  const late = lateBy(party, now);
  const dueIn = party.time != null ? Math.ceil((party.time - now) / 60_000) : 0;
  const soon = late > 0 || dueIn <= 15;
  const when =
    late > 0
      ? `${fmtDuration(late)} late`
      : dueIn <= 15
        ? `Due in ${fmtDuration(Math.max(0, dueIn))}`
        : "";
  const status = noTable ? (
    <StatusLine tone="warning">
      {when
        ? `${when}\u00a0· ${noTableWords(now).toLowerCase()}`
        : noTableWords(now)}
    </StatusLine>
  ) : slipping ? (
    <>
      {when && (
        <StatusLine tone={late >= LATE_GRACE_MIN ? "warning" : undefined}>
          {when}
        </StatusLine>
      )}
      <StatusLine>
        <SlipLine slip={slipping} compact />
      </StatusLine>
    </>
  ) : when ? (
    <StatusLine tone={late >= LATE_GRACE_MIN ? "warning" : undefined}>
      {when}
    </StatusLine>
  ) : null;
  return (
    <li
      className="row border-vesper-border-tertiary gap-vesper-3 px-vesper-5 py-vesper-4 flex items-start border-b"
      aria-current={selected || undefined}
    >
      <Typography
        variant="label-md"
        className="text-vesper-text-secondary pt-vesper-3 w-vesper-10 shrink-0 tabular-nums"
      >
        {fmtTime(party.time ?? now)}
      </Typography>
      <PartySize size={party.size} />
      <div
        className={`gap-vesper-2 flex min-h-vesper-10 min-w-0 flex-1 flex-col ${status ? "" : "justify-center"}`}
      >
        <button type="button" className="row-link" onClick={onOpen}>
          <Typography
            as="span"
            variant="copy-md-bold"
            className="line-clamp-2"
            title={party.name}
          >
            {party.name}
          </Typography>
        </button>
        {status}
        <NotesLine notes={party.notes} />
      </div>
      {soon && onArrived ? (
        <Button
          size="md"
          variant="subtle"
          className="row-lift shrink-0"
          onClick={onArrived}
        >
          Arrived
        </Button>
      ) : (
        <CaretRight
          width={16}
          height={16}
          aria-hidden
          className="text-vesper-icon-tertiary mt-vesper-3 shrink-0"
        />
      )}
    </li>
  );
}

/** A finished reservation, shown quietly under "Earlier tonight". */
export function EarlierRow({ party, now }: { party: Party; now: number }) {
  const outcome =
    party.status === "noshow"
      ? "No-show"
      : party.status === "left"
        ? `Walked out ${fmtTime(party.removedAt ?? now)}`
        : party.status === "seated"
          ? `At ${tablesLabel(party.tableIds ?? []).toLowerCase()}`
          : `Left ${fmtTime(party.leftAt ?? now)}`;
  return (
    <li className="border-vesper-border-tertiary gap-vesper-3 px-vesper-5 py-vesper-3 flex items-center border-b">
      <Typography
        variant="label-md"
        className="text-vesper-text-tertiary w-vesper-10 shrink-0 tabular-nums"
      >
        {fmtTime(party.time ?? now)}
      </Typography>
      <Typography
        variant="label-md"
        className="text-vesper-text-secondary min-w-0 flex-1 truncate"
        title={party.name}
      >
        {party.name} · {party.size}
      </Typography>
      <Typography
        variant="label-sm"
        className="text-vesper-text-tertiary shrink-0 whitespace-nowrap"
      >
        {outcome}
      </Typography>
    </li>
  );
}
