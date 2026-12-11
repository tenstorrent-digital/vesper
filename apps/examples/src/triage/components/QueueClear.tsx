import { Typography } from "@tenstorrent/vesper/typography";

import type { ReplyLog } from "../data/types";
import type { Row } from "../data/views";

import { useStore } from "../data/store";
import { HOUR } from "../lib/clock";
import { clockTime, hourLabel, isToday, long, whenFuture } from "../lib/format";
import { inboxPath, navigate } from "../lib/router";
import { ClockFace } from "./atoms";

/**
 * Today's replies as stopped clocks on the day's axis, the horizon looking
 * back: quiet checks for replies within target, red for the ones that missed.
 */
function DayOfReplies({ log, now }: { log: ReplyLog[]; now: number }) {
  const start = new Date(now);
  start.setHours(8, 0, 0, 0);
  const from = Math.min(start.getTime(), ...log.map((entry) => entry.at));
  const span = Math.max(HOUR, now - from);
  const hours: number[] = [];
  // hour ticks, leaving room for "Now" at the right end
  for (let t = Math.ceil(from / HOUR) * HOUR; t < now - span * 0.1; t += HOUR)
    hours.push(t);
  // faces that would touch move to a second row
  const ends = [-Infinity, -Infinity];
  const placed = log
    .toSorted((a, b) => a.at - b.at)
    .map((entry) => {
      const x = (entry.at - from) / span;
      let level = ends.findIndex((end) => x - end >= 0.035);
      if (level === -1) level = 0;
      ends[level] = x;
      return { entry, x, level };
    });
  return (
    <figure className="m-0 flex flex-col gap-vesper-2">
      <div
        className="relative h-vesper-10 border-b border-vesper-border-secondary"
        // clock faces drawn as one picture, so there's no <img> to use, and the role names it
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="img"
        aria-label={`${log.length} replies today; ${log.filter((e) => !e.withinTarget).length} missed the target`}
      >
        {placed.map(({ entry, x, level }) => (
          <span
            key={entry.at}
            className="absolute -translate-x-1/2"
            style={{ left: `${x * 100}%`, bottom: 4 + level * 16 }}
            title={`${clockTime(entry.at)} · replied in ${entry.tookMin} min${entry.withinTarget ? "" : ", past the target"}`}
          >
            {entry.withinTarget ? (
              <ClockFace used={1} state="ok" size={12} replied="late" />
            ) : (
              <ClockFace used={1} state="over" size={12} />
            )}
          </span>
        ))}
      </div>
      <div className="relative h-vesper-3" aria-hidden="true">
        {hours.map((t) => (
          <Typography
            key={t}
            as="span"
            variant="label-xs"
            className="absolute -translate-x-1/2 whitespace-nowrap text-vesper-text-tertiary"
            style={{ left: `${((t - from) / span) * 100}%` }}
          >
            {hourLabel(t)}
          </Typography>
        ))}
        <Typography
          as="span"
          variant="label-xs"
          className="absolute right-0 text-vesper-text-secondary"
        >
          Now
        </Typography>
      </div>
    </figure>
  );
}

/** the pane when nothing is waiting: the day so far, and what comes back next */
export function QueueClear({ snoozed, now }: { snoozed: Row[]; now: number }) {
  const replyLog = useStore((state) => state.replyLog);
  const today = replyLog.filter((log) => isToday(log.at, now));
  const within = today.filter((log) => log.withinTarget).length;
  const sorted = today.map((log) => log.tookMin).toSorted((a, b) => a - b);
  const median = sorted.length
    ? sorted[Math.floor((sorted.length - 1) / 2)]
    : null;

  return (
    <div className="pane-scroll h-full overflow-y-auto px-vesper-6 py-vesper-8">
      <div className="flex max-w-[34rem] flex-col gap-vesper-8">
        <div className="flex flex-col gap-vesper-3">
          <Typography as="h2" variant="heading-lg">
            Queue clear
          </Typography>
          {today.length > 0 && (
            <Typography
              variant="copy-md"
              className="text-vesper-text-secondary"
            >
              {today.length} replies today, {within} within target. Median reply
              time {median !== null ? long(median * 60_000) : "—"}.
            </Typography>
          )}
        </div>
        {today.length > 0 && <DayOfReplies log={today} now={now} />}
        {snoozed.length > 0 && (
          <section className="flex flex-col gap-vesper-3">
            <Typography
              as="h3"
              variant="label-sm-bold"
              className="text-vesper-text-secondary"
            >
              Coming back
            </Typography>
            <ul className="m-0 list-none border-t border-vesper-border-tertiary p-0">
              {snoozed.map((row) => (
                <li
                  key={row.conversation.id}
                  className="border-b border-vesper-border-tertiary"
                >
                  <a
                    href={inboxPath("snoozed", row.conversation.id)}
                    onClick={(event) => {
                      if (event.metaKey || event.ctrlKey) return;
                      event.preventDefault();
                      navigate(inboxPath("snoozed", row.conversation.id));
                    }}
                    className="row -mx-vesper-2 grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-vesper-4 rounded-vesper-1 px-vesper-2 py-vesper-3 text-inherit no-underline"
                  >
                    <span className="flex min-w-0 flex-col gap-vesper-1">
                      <Typography
                        as="span"
                        variant="label-md"
                        className="truncate"
                      >
                        {row.customer.name}
                      </Typography>
                      <Typography
                        as="span"
                        variant="label-xs"
                        className="truncate text-vesper-text-tertiary"
                      >
                        {row.conversation.subject}
                      </Typography>
                    </span>
                    <Typography
                      as="span"
                      variant="label-sm"
                      className="tabular-nums whitespace-nowrap text-vesper-text-secondary"
                    >
                      {whenFuture(row.conversation.snoozedUntil!, now)}
                    </Typography>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}
