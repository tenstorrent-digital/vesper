import { Warning } from "@tenstorrent/vesper/icons";
import { Typography } from "@tenstorrent/vesper/typography";

import { ROOMS, TABLES, TABLE_BY_ID } from "../data/floor";
import {
  LATE_GRACE_MIN,
  STAGE_LABEL,
  afterLastSeating,
  lateBy,
  type TablePlan,
  type TableView,
} from "../model/derive";
import { fmtTime } from "../model/format";
import { joinedSeats } from "../model/geometry";
import { GroupLabel } from "../ui/bits";
import { describeTable, metaFor } from "./FloorPlan";

const STATUS_WORD: Record<TableView["status"], string> = {
  free: "Free",
  held: "Held",
  clearing: "Needs clearing",
  ...STAGE_LABEL,
};

/** Seats at a table, or at two pushed together (the chairs at the join go). */
const seatsOf = (view: TableView) => {
  const other = view.joined[0] ? TABLE_BY_ID.get(view.joined[0]) : undefined;
  return other ? joinedSeats(view.table, other) : view.table.seats;
};

const num = (id: string) => Number.parseInt(id, 10);

function SeatDots({ view }: { view: TableView }) {
  const occupied = ["seated", "ordered", "dessert"].includes(view.status);
  const seats = seatsOf(view);
  const guests = occupied ? Math.min(view.party?.size ?? 0, seats) : 0;
  return (
    <span aria-hidden className="gap-vesper-half flex">
      {Array.from({ length: seats }, (_, i) => (
        <span
          key={i}
          className="size-[6px] rounded-[1px] border"
          style={{
            borderColor:
              i < guests
                ? "var(--vesper-color-stone-600)"
                : "var(--vesper-color-border-primary)",
            background:
              i < guests
                ? "var(--vesper-color-stone-600)"
                : "var(--vesper-color-background-primary)",
          }}
        />
      ))}
    </span>
  );
}

/** On a phone the floor becomes a grid of tiles, one per table, grouped by room. */
export function TableTiles({
  views,
  plan,
  now,
  onSelect,
}: {
  views: Map<string, TableView>;
  plan: TablePlan;
  now: number;
  onSelect: (tableId: string) => void;
}) {
  /** a booking 10 minutes or more late: amber, like the floor's plate */
  const keptLate = (view: TableView) => {
    const entry = plan.byTable.get(view.table.id);
    return Boolean(
      entry &&
      entry.party.status === "booked" &&
      lateBy(entry.party, now) >= LATE_GRACE_MIN,
    );
  };
  const opening = (id: string) => {
    const half = views.get(id);
    return (
      half?.status === "free" || half?.status === "clearing" || half?.freeSoon
    );
  };
  /**
   * "Next" and a surname ("Szabo"), with the booking time for a reservation
   * that isn't here yet ("Rahman 8:00"). A pair adds its other half ("Yilmaz ·
   * with 4") and the time they're ready together (amber after the last seating).
   */
  const keptFor = (view: TableView) => {
    const entry = plan.byTable.get(view.table.id);
    if (!entry || entry.party.status === "seated" || view.status === "held")
      return null;
    if (!entry.tableIds.some(opening)) return null;
    const last = entry.party.name.split(" ").slice(-1)[0];
    // the booking time stays with the name
    const time =
      entry.party.status === "booked" && entry.party.time != null
        ? `\u00a0${fmtTime(entry.party.time)}`
        : "";
    const partner = entry.tableIds.filter((id) => id !== view.table.id);
    return partner.length
      ? {
          lead: `Next: ${last}${time}\u00a0· with ${partner.join(" + ")}\u00a0· `,
          at: fmtTime(entry.at),
          after: afterLastSeating(entry.at, now),
        }
      : { lead: `Next: ${last}${time}` };
  };
  return (
    <div className="gap-vesper-6 flex flex-col">
      {ROOMS.map((room) => (
        <section key={room.id} className="gap-vesper-2 flex flex-col">
          <GroupLabel as="h2">{room.name}</GroupLabel>
          <div className="gap-vesper-2 grid grid-cols-3">
            {TABLES.filter((table) => table.room === room.id).map((table) => {
              const view = views.get(table.id);
              // two tables pushed together are one tile, under the first
              if (
                !view ||
                view.joined.some((other) => num(other) < num(table.id))
              )
                return null;
              const ids = [table.id, ...view.joined].toSorted(
                (a, b) => num(a) - num(b),
              );
              const meta = metaFor(view);
              const kept = keptFor(view);
              return (
                <button
                  key={table.id}
                  type="button"
                  className="tile pressable p-vesper-2 gap-vesper-2 flex min-h-[72px] cursor-pointer flex-col items-stretch text-left"
                  data-status={view.status}
                  data-late={view.overBy > 0 || view.dirtyOverdue}
                  aria-label={describeTable(view)}
                  onClick={() => onSelect(table.id)}
                >
                  <span
                    className={
                      ids.length > 1
                        ? "gap-vesper-2 flex flex-col items-start"
                        : "flex items-center justify-between"
                    }
                  >
                    <span className="gap-vesper-1 flex items-center">
                      <Typography
                        as="span"
                        variant="label-lg-bold"
                        className="whitespace-nowrap tabular-nums"
                      >
                        {ids.join("+")}
                      </Typography>
                      {view.party?.notes.allergy &&
                        view.status !== "clearing" && (
                          <Warning width={13} height={13} aria-hidden />
                        )}
                    </span>
                    <SeatDots view={view} />
                  </span>
                  <span className="gap-vesper-1 bg-vesper-background-primary/90 rounded-vesper-1 -mx-vesper-1 px-vesper-1 py-vesper-half mt-auto flex w-fit max-w-full flex-col">
                    <Typography
                      as="span"
                      variant="label-xs"
                      className="text-vesper-text-secondary block truncate"
                    >
                      {view.status === "held" && view.party
                        ? `Held for ${view.party.name.split(" ").slice(-1)[0]}`
                        : STATUS_WORD[view.status]}
                    </Typography>
                    {meta && (
                      <Typography
                        as="span"
                        variant={meta.tone ? "label-xs-bold" : "label-xs"}
                        className={`tabular-nums ${
                          meta.tone === "late"
                            ? "text-vesper-text-warning"
                            : meta.tone === "soon"
                              ? "text-vesper-text-primary"
                              : "text-vesper-text-secondary"
                        }`}
                      >
                        {meta.text}
                      </Typography>
                    )}
                    {kept && (
                      <Typography
                        as="span"
                        variant="copy-xxs"
                        className={`line-clamp-3 tabular-nums ${keptLate(view) ? "text-vesper-text-warning" : "text-vesper-text-secondary"}`}
                      >
                        {kept.lead}
                        {kept.at && (
                          <span
                            className={
                              kept.after ? "text-vesper-text-warning" : ""
                            }
                          >
                            {kept.at}
                          </span>
                        )}
                      </Typography>
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
