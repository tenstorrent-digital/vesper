import { useEffect, useLayoutEffect, useRef, useState } from "react";

import { Typography } from "@tenstorrent/vesper/typography";

import {
  AXIS,
  type RoomId,
  SESSIONS,
  type Session,
  type TrackId,
  formatTime,
  isTalk,
  roomById,
} from "../data/schedule";

export interface TraceLane {
  day: 1 | 2;
  room: RoomId;
}

export interface TraceGroup {
  label?: string;
  lanes: TraceLane[];
}

interface TraceProps {
  groups: TraceGroup[];
  axis?: { from: number; to: number };
  activeId?: string | null;
  onHover?: (id: string | null) => void;
  onSelect?: (id: string) => void;
  /** tracks to keep at full strength (the others dim), or every track when it's empty */
  tracks?: readonly TrackId[];
  saved?: readonly string[];
  /** show only saved talks at full strength */
  savedOnly?: boolean;
  playhead?: { day: 1 | 2; minutes: number } | null;
  animate?: boolean;
  /** below this many px per minute the lanes scroll sideways instead of shrinking */
  minPxPerMinute?: number;
  /** add a "You" lane per day with the saved talks, overlaps marked */
  you?: boolean;
  /** keep only these sessions at full strength */
  highlight?: readonly string[];
  label: string;
}

let played = false;

/** empty defaults that stay the same arrays from one render to the next */
const NO_TRACKS: readonly TrackId[] = [];
const NOTHING_SAVED: readonly string[] = [];

/** label-xs is ~5.9px per character in Inter Tight, plus the span's padding */
const fits = (text: string, px: number) => text.length * 5.9 + 10 <= px;
/** room for at least two letters and an ellipsis */
const roomForLabel = (px: number) => px >= 30;

const sessionsIn = ({ day, room }: TraceLane) => {
  const own = SESSIONS.filter((s) => s.day === day && s.room === room);
  // shared breaks only show where the room is actually idle
  const shared = SESSIONS.filter(
    (s) =>
      s.day === day &&
      s.room === null &&
      !own.some((o) => isTalk(o) && o.start < s.end && s.start < o.end),
  );
  return [...own, ...shared].toSorted((a, b) => a.start - b.start);
};

/**
 * The schedule drawn as a profiler trace, with a lane for each room and a
 * playhead at the current time. Talks are spans colored by track, and breaks
 * are hatched idle time.
 */
export function Trace({
  groups,
  axis = AXIS,
  activeId,
  onHover,
  onSelect,
  tracks = NO_TRACKS,
  saved = NOTHING_SAVED,
  savedOnly = false,
  playhead,
  animate = false,
  minPxPerMinute = 1.7,
  you = false,
  highlight,
  label,
}: TraceProps) {
  const [enter] = useState(() => animate && !played);
  useEffect(() => {
    if (enter) played = true;
  }, [enter]);

  const span = axis.to - axis.from;
  const at = (minutes: number) => ((minutes - axis.from) / span) * 100;
  const hours = Array.from(
    { length: Math.floor(span / 60) + 1 },
    (_, i) => Math.ceil(axis.from / 60) * 60 + i * 60,
  ).filter((hour) => hour <= axis.to);

  // measure the lane width so labels only show when they fit whole
  const laneRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [laneWidth, setLaneWidth] = useState(0);
  useLayoutEffect(() => {
    const lane = laneRef.current;
    if (!lane) return undefined;
    const observer = new ResizeObserver(([entry]) =>
      setLaneWidth(entry.contentRect.width),
    );
    observer.observe(lane);
    return () => observer.disconnect();
  }, []);
  const pxPerMinute = laneWidth / span;
  // keep hour ticks at least ~60px apart
  const tickEvery =
    pxPerMinute > 0 ? Math.max(1, Math.ceil(60 / (60 * pxPerMinute))) : 1;
  const compact = highlight !== undefined;

  // on a phone the lanes scroll sideways: open them at the playhead, or at the first talk
  const firstTalk = Math.min(
    ...groups.flatMap((group) =>
      group.lanes.flatMap((lane) =>
        SESSIONS.filter(
          (s) => s.day === lane.day && s.room === lane.room && isTalk(s),
        ).map((s) => s.start),
      ),
    ),
  );
  const focusMinutes = playhead?.minutes ?? firstTalk;
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller || scroller.scrollWidth <= scroller.clientWidth) return;
    const x = ((focusMinutes - axis.from) / span) * (scroller.scrollWidth - 64);
    scroller.scrollLeft = Math.max(
      0,
      x - (playhead ? scroller.clientWidth / 3 : 24),
    );
  }, [focusMinutes, axis.from, span, laneWidth, playhead]);

  let index = 0;
  const dimmed = (session: Session) =>
    tracks.length > 0 && (!session.track || !tracks.includes(session.track));
  const ghost = (session: Session) => savedOnly && !saved.includes(session.id);
  const muted = (session: Session) =>
    highlight !== undefined && !highlight.includes(session.id);

  return (
    <div ref={scrollerRef} className="no-scrollbar overflow-x-auto">
      {/* the readout above follows the pointer, and leaving the trace clears it */}
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <div
        // a group of span buttons, named as one trace (a fieldset would announce a form)
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="group"
        aria-label={label}
        className={`grid ${enter ? "trace-enter" : ""}`}
        style={{
          gridTemplateColumns: `max-content minmax(${Math.round(span * minPxPerMinute)}px, 1fr)`,
        }}
        onMouseLeave={() => onHover?.(null)}
      >
        {/* hour axis */}
        <span className="trace-room sticky left-0 z-[3]" />
        <div className="relative z-0 mb-vesper-2 h-vesper-4" aria-hidden="true">
          {hours
            .filter(
              (hour, i) =>
                (i % tickEvery === 0 && hour !== axis.to) || tickEvery === 1,
            )
            .filter(
              (hour) =>
                !playhead ||
                Math.abs(hour - playhead.minutes) * pxPerMinute > 36,
            )
            .map((hour) => (
              <Typography
                key={hour}
                as="span"
                variant="label-xs"
                className={`absolute top-0 tabular-nums text-vesper-text-tertiary ${hour === axis.from ? "" : hour === axis.to ? "-translate-x-full" : "-translate-x-1/2"}`}
                style={{ left: `${at(hour)}%` }}
              >
                {formatTime(hour)}
              </Typography>
            ))}
          {playhead &&
            groups.some((group) =>
              group.lanes.some((lane) => lane.day === playhead.day),
            ) &&
            playhead.minutes >= axis.from &&
            playhead.minutes <= axis.to && (
              <Typography
                as="span"
                variant="label-xs-bold"
                className="absolute top-[-2px] z-[1] -translate-x-1/2 rounded-vesper-half bg-vesper-background-inverse-primary px-vesper-1 py-vesper-half tabular-nums text-vesper-text-inverse-primary"
                style={{ left: `${at(playhead.minutes)}%` }}
              >
                {formatTime(playhead.minutes)}
              </Typography>
            )}
        </div>

        {groups.map((group, g) => (
          <div key={g} className="contents">
            {group.label && (
              <Typography
                as="span"
                variant="label-xs-mono"
                className={`sticky left-0 z-[2] col-span-2 w-max uppercase text-vesper-text-tertiary ${g > 0 ? "mt-vesper-4" : ""} mb-vesper-1`}
              >
                {group.label}
              </Typography>
            )}
            {group.lanes.map((lane, l) => (
              <div key={`${lane.day}-${lane.room}`} className="contents">
                <Typography
                  as="span"
                  variant="label-sm"
                  className="trace-room sticky left-0 z-[3] flex items-center self-stretch whitespace-nowrap pr-vesper-3 pb-vesper-1 text-vesper-text-secondary"
                >
                  {roomById[lane.room].name}
                </Typography>
                <div
                  ref={g === 0 && l === 0 ? laneRef : undefined}
                  className="relative z-0 mb-vesper-1 h-vesper-10 rounded-vesper-1 bg-vesper-tint-neutral-100"
                >
                  {hours
                    .slice(1)
                    .filter((hour) => hour < axis.to)
                    .map((hour) => (
                      <span
                        key={hour}
                        aria-hidden="true"
                        className="absolute inset-y-0 w-px bg-vesper-tint-neutral-200"
                        style={{ left: `${at(hour)}%` }}
                      />
                    ))}
                  {sessionsIn(lane)
                    .filter(
                      (session) =>
                        session.end > axis.from && session.start < axis.to,
                    )
                    .map((session) => {
                      const start = Math.max(session.start, axis.from);
                      const end = Math.min(session.end, axis.to);
                      const width = (end - start) * pxPerMinute;
                      const style = {
                        left: `${at(start)}%`,
                        width: `calc(${at(end) - at(start)}% - 2px)`,
                        // the sweep staggers spans by `index`, which counts them in
                        // reading order while this render maps them, and nothing
                        // changes it after the render
                        // oxlint-disable-next-line react/immutability
                        ["--i" as string]: index++,
                      };
                      if (!isTalk(session)) {
                        return (
                          <span
                            key={session.id}
                            className="trace-idle"
                            style={style}
                            title={`${formatTime(session.start)}–${formatTime(session.end)} ${session.title}`}
                          >
                            {!compact &&
                              session.end - session.start >= 30 &&
                              fits(session.short, width) && (
                                <Typography
                                  as="span"
                                  variant="label-xs"
                                  className="trace-label"
                                >
                                  {session.short}
                                </Typography>
                              )}
                          </span>
                        );
                      }
                      if (muted(session)) {
                        return (
                          <span
                            key={session.id}
                            className="trace-span"
                            data-muted="true"
                            style={style}
                            aria-hidden="true"
                          />
                        );
                      }
                      return (
                        <button
                          key={session.id}
                          type="button"
                          className="trace-span"
                          data-track={session.track}
                          data-active={activeId === session.id}
                          data-dim={dimmed(session)}
                          data-ghost={ghost(session)}
                          data-saved={saved.includes(session.id)}
                          data-current={
                            !!playhead &&
                            lane.day === playhead.day &&
                            session.start <= playhead.minutes &&
                            playhead.minutes < session.end
                          }
                          data-past={
                            !!playhead &&
                            (lane.day < playhead.day ||
                              (lane.day === playhead.day &&
                                session.end <= playhead.minutes))
                          }
                          style={style}
                          aria-label={`${formatTime(session.start)}–${formatTime(session.end)}, ${roomById[lane.room].name}: ${session.title}`}
                          onMouseEnter={() => onHover?.(session.id)}
                          onFocus={() => onHover?.(session.id)}
                          onClick={() => onSelect?.(session.id)}
                        >
                          {roomForLabel(width) && (
                            <Typography
                              as="span"
                              variant="label-xs"
                              className="trace-label"
                            >
                              {session.short}
                            </Typography>
                          )}
                        </button>
                      );
                    })}
                  {playhead &&
                    playhead.day === lane.day &&
                    playhead.minutes >= axis.from &&
                    playhead.minutes <= axis.to && (
                      <span
                        className="playhead"
                        style={{ left: `${at(playhead.minutes)}%` }}
                        aria-hidden="true"
                      />
                    )}
                </div>
              </div>
            ))}
            {you && group.lanes[0] && (
              <YouLane
                playhead={playhead}
                pxPerMinute={pxPerMinute}
                day={group.lanes[0].day}
                saved={saved}
                at={at}
                axis={axis}
                onSelect={onSelect}
                onHover={onHover}
                activeId={activeId}
              />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/** The saved talks as their own lane. Overlapping saves split the lane and get a bracket. */
function YouLane({
  playhead,
  pxPerMinute,
  day,
  saved,
  at,
  axis,
  onSelect,
  onHover,
  activeId,
}: {
  playhead?: { day: 1 | 2; minutes: number } | null;
  pxPerMinute: number;
  day: 1 | 2;
  saved: readonly string[];
  at: (minutes: number) => number;
  axis: { from: number; to: number };
  onSelect?: (id: string) => void;
  onHover?: (id: string | null) => void;
  activeId?: string | null;
}) {
  const mine = SESSIONS.filter(
    (s) =>
      s.day === day &&
      saved.includes(s.id) &&
      s.end > axis.from &&
      s.start < axis.to,
  );
  const overlapping = (a: Session) =>
    mine.filter((b) => b.id !== a.id && a.start < b.end && b.start < a.end);
  const row = new Map<string, number>();
  mine.forEach((session) => {
    const top = overlapping(session).some((other) => row.get(other.id) === 0);
    row.set(session.id, top ? 1 : 0);
  });
  const clashes: { start: number; end: number }[] = [];
  mine.forEach((a, i) =>
    mine.slice(i + 1).forEach((b) => {
      const start = Math.max(a.start, b.start);
      const end = Math.min(a.end, b.end);
      if (start < end) clashes.push({ start, end });
    }),
  );
  return (
    <div className="contents">
      <Typography
        as="span"
        variant="label-sm-bold"
        className="trace-room sticky left-0 z-[3] flex items-center self-stretch whitespace-nowrap pt-vesper-2 pr-vesper-3 pb-vesper-1"
      >
        You
      </Typography>
      <div
        className={`relative z-0 mt-vesper-2 mb-vesper-1 rounded-vesper-1 border border-dashed border-vesper-border-secondary ${clashes.length ? "h-vesper-16" : "h-vesper-10"}`}
      >
        {mine.length === 0 && (
          <Typography
            as="span"
            variant="label-xs"
            className="sticky left-vesper-20 inline-flex h-full items-center whitespace-nowrap px-vesper-2 text-vesper-text-tertiary"
          >
            Talks you save line up here
          </Typography>
        )}
        {mine.map((session) => {
          const split = overlapping(session).length > 0;
          const r = row.get(session.id) ?? 0;
          return (
            <button
              key={session.id}
              type="button"
              className="trace-span"
              data-track={session.track}
              data-active={activeId === session.id}
              data-past={
                !!playhead &&
                (day < playhead.day ||
                  (day === playhead.day && session.end <= playhead.minutes))
              }
              style={{
                left: `${at(Math.max(session.start, axis.from))}%`,
                width: `calc(${at(Math.min(session.end, axis.to)) - at(Math.max(session.start, axis.from))}% - 2px)`,
                ...(split
                  ? {
                      top: r === 0 ? 3 : "calc(50% + 1px)",
                      bottom: r === 0 ? "calc(50% + 1px)" : 3,
                    }
                  : {}),
              }}
              aria-label={`Saved: ${formatTime(session.start)}–${formatTime(session.end)}, ${session.title}`}
              onMouseEnter={() => onHover?.(session.id)}
              onFocus={() => onHover?.(session.id)}
              onClick={() => onSelect?.(session.id)}
            >
              {roomForLabel(
                (Math.min(session.end, axis.to) -
                  Math.max(session.start, axis.from)) *
                  pxPerMinute,
              ) && (
                <Typography
                  as="span"
                  variant="label-xs"
                  className="trace-label"
                >
                  {session.short}
                </Typography>
              )}
            </button>
          );
        })}
        {playhead &&
          playhead.day === day &&
          playhead.minutes >= axis.from &&
          playhead.minutes <= axis.to && (
            <span
              className="playhead"
              style={{ left: `${at(playhead.minutes)}%` }}
              aria-hidden="true"
            />
          )}
        {clashes.map((clash, i) => (
          <span
            key={i}
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 rounded-vesper-half"
            style={{
              left: `${at(clash.start)}%`,
              width: `${at(clash.end) - at(clash.start)}%`,
              boxShadow:
                "inset 0 0 0 2px var(--vesper-color-border-warning-base)",
            }}
          >
            <Typography
              as="span"
              variant="label-xs-bold"
              className="absolute top-vesper-1 left-full ml-vesper-1 whitespace-nowrap rounded-vesper-half bg-vesper-background-primary px-vesper-1 tabular-nums text-vesper-text-warning"
            >
              {clash.end - clash.start} min overlap
            </Typography>
          </span>
        ))}
      </div>
    </div>
  );
}
