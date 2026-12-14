import { Typography } from "@tenstorrent/vesper/typography";

import { format } from "../lib/clock";

export type DayMark = { id: string; state: "pending" | "late" | "done" };
export type DayPlan = { offset: number; date: Date; marks: DayMark[] };

const MARK_COLOR: Record<DayMark["state"], string> = {
  pending: "var(--vesper-color-icon-tertiary)",
  late: "var(--vesper-color-background-warning-base)",
  done: "var(--sprout-water)",
};

const MAX_MARKS = 4;

/**
 * The week ahead, like a calendar's week strip: one mark per plant that comes
 * due that day. Today's date is bold (and in the accent when another day is
 * picked). The picked day is in a filled circle, and its plants show below.
 * Two weeks wrap onto two rows, for planning a trip.
 */
export function WeekStrip({
  days,
  selected,
  onSelect,
  band,
}: {
  days: DayPlan[];
  selected: number | null;
  onSelect: (offset: number) => void;
  /** a run of days to tint behind the dates, such as a trip away */
  band?: [number, number] | null;
}) {
  return (
    <div
      className="grid grid-cols-7 gap-y-vesper-2"
      // the days are named as one set (a fieldset would announce a form)
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
      role="group"
      aria-label={days.length > 7 ? "The next two weeks" : "This week"}
    >
      {days.map((day) => {
        const isSelected = day.offset === selected;
        const isToday = day.offset === 0;
        const pending = day.marks.filter(
          (mark) => mark.state !== "done",
        ).length;
        const done = day.marks.length - pending;
        const shown = day.marks.slice(0, MAX_MARKS);
        const more = day.marks.length - shown.length;
        return (
          <button
            key={day.offset}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(day.offset)}
            className="sprout-focus group flex cursor-pointer flex-col items-center gap-vesper-2 rounded-vesper-2 py-vesper-2"
          >
            <Typography
              as="span"
              variant="label-sm"
              className={`whitespace-nowrap ${isToday ? "text-vesper-text-primary" : "text-vesper-text-tertiary"}`}
              aria-hidden="true"
            >
              {format.weekdayShort(day.date)}
            </Typography>
            <span
              aria-hidden="true"
              className="relative flex w-full justify-center"
            >
              {band && day.offset >= band[0] && day.offset <= band[1] && (
                <span
                  className={`absolute inset-y-0 bg-vesper-tint-neutral-200 ${
                    day.offset === band[0]
                      ? "left-1/2 rounded-l-full"
                      : "left-0"
                  } ${day.offset === band[1] ? "right-1/2 rounded-r-full" : "right-0"} ${
                    band[0] === band[1] ? "hidden" : ""
                  }`}
                />
              )}
              <span
                className={`relative flex size-vesper-8 items-center justify-center rounded-full transition-[background-color,transform] duration-vesper-fast ease-[var(--ease-out)] group-active:scale-90 ${
                  isSelected
                    ? "bg-vesper-tint-neutral-300"
                    : "group-hover:bg-vesper-state-neutral-hover"
                }`}
              >
                <Typography
                  as="span"
                  variant={isToday ? "label-md-bold" : "label-md"}
                  className={`tabular-nums ${isToday && !isSelected ? "text-vesper-text-accent" : ""}`}
                >
                  {day.date.getDate()}
                </Typography>
              </span>
            </span>
            <span
              aria-hidden="true"
              className="flex h-[12px] items-center justify-center gap-[3px]"
            >
              {shown.map((mark) => (
                <span
                  key={mark.id}
                  className="size-[6px] shrink-0 rounded-full"
                  style={{ background: MARK_COLOR[mark.state] }}
                />
              ))}
              {more > 0 && (
                <Typography
                  as="span"
                  variant="label-xs"
                  className="pl-[1px] text-vesper-text-tertiary tabular-nums"
                >
                  {`+${more}`}
                </Typography>
              )}
            </span>
            <span className="sr-only">
              {`${isToday ? "Today, " : ""}${format.fullDate(day.date)}: ${pending} to water${done ? `, ${done} watered` : ""}`}
            </span>
          </button>
        );
      })}
    </div>
  );
}
