import { type ReactNode, useRef, useState } from "react";

import { Button } from "@tenstorrent/vesper/button";
import { Chip } from "@tenstorrent/vesper/chip";
import { Material } from "@tenstorrent/vesper/material";
import {
  TabPanel,
  TabTrigger,
  TabsList,
  TabsRoot,
} from "@tenstorrent/vesper/tabs";
import { TextButton } from "@tenstorrent/vesper/text-button";
import { Typography } from "@tenstorrent/vesper/typography";

import { SaveButton, clashesWith } from "../components/save";
import { Trace } from "../components/Trace";
import { TraceReadout } from "../components/TraceReadout";
import { TrackLegend } from "../components/TrackLegend";
import {
  Container,
  PageHeader,
  TrackName,
  TrackSwatch,
} from "../components/ui";
import {
  DAYS,
  FORMAT_LABEL,
  ROOMS,
  type RoomId,
  SESSIONS,
  type Session,
  TRACKS,
  type TrackId,
  formatTime,
  isTalk,
  roomById,
  sessionById,
} from "../data/schedule";
import { speakerById } from "../data/speakers";
import {
  EVENT_STARTS,
  eventDayAt,
  splitDuration,
  torontoParts,
  useNow,
} from "../lib/clock";
import { useLocation, useSetParams, withBase } from "../lib/router";
import { useSaved } from "../lib/saved";

const TALK_COUNT = SESSIONS.filter(isTalk).length;

/** each day's trace runs from its first to its last session */
const dayAxis = (day: 1 | 2) => {
  const sessions = SESSIONS.filter((s) => s.day === day);
  return {
    from: Math.min(...sessions.map((s) => s.start)),
    to: Math.max(...sessions.map((s) => s.end)),
  };
};

type View = "1" | "2" | "mine";

export function Schedule() {
  const { params } = useLocation();
  const setParams = useSetParams();
  const saved = useSaved();
  const time = useNow(30_000);
  const today = eventDayAt(time);
  const { minutes } = torontoParts(time);
  const live =
    today !== null &&
    minutes >= dayAxis(today).from &&
    minutes <= dayAxis(today).to;

  const requested = params.get("day");
  const view: View =
    requested === "mine" || requested === "1" || requested === "2"
      ? requested
      : today === 2
        ? "2"
        : "1";
  const tracks = (params.get("track")?.split(",").filter(Boolean) ??
    []) as TrackId[];
  const [hovered, setHovered] = useState<string | null>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<HTMLDivElement>(null);

  const toggleTrack = (id: TrackId) => {
    const next = tracks.includes(id)
      ? tracks.filter((t) => t !== id)
      : [...tracks, id];
    setParams({ track: next.join(",") || null });
  };
  const visible = (session: Session): boolean =>
    (!isTalk(session) && tracks.length === 0) ||
    (isTalk(session) &&
      (tracks.length === 0 ||
        (!!session.track && tracks.includes(session.track))));

  const countFor = (id: TrackId) =>
    SESSIONS.filter(
      (s) =>
        isTalk(s) &&
        s.track === id &&
        (view === "mine" ? saved.includes(s.id) : s.day === Number(view)),
    ).length;
  const until = splitDuration(EVENT_STARTS - time);
  const clearFilters = () => setParams({ track: null });

  return (
    <Container>
      <PageHeader
        title="Schedule"
        facts={
          <>
            September 17–18 · Hall A and Room B · {TALK_COUNT} sessions
            {!today && until.days > 0 && (
              <span className="text-vesper-text-tertiary">
                {" "}
                · starts in {until.days} days
              </span>
            )}
          </>
        }
      />

      {live && <NowBoard day={today} minutes={minutes} saved={saved} />}

      <TabsRoot
        value={view}
        onValueChange={(value) => {
          setParams({ day: value });
          // if the bar is stuck, bring the new tab's content to the top
          const bar = barRef.current;
          if (bar && bar.getBoundingClientRect().top <= 56)
            requestAnimationFrame(() =>
              anchorRef.current?.scrollIntoView({ block: "start" }),
            );
        }}
      >
        <div
          ref={anchorRef}
          className="scroll-mt-vesper-14"
          aria-hidden="true"
        />
        <div
          ref={barRef}
          className="sticky top-vesper-14 z-[5] -mx-vesper-4 flex flex-col gap-vesper-3 bg-vesper-background-primary px-vesper-4 pt-vesper-2 pb-vesper-3 md:-mx-vesper-8 md:px-vesper-8 lg:flex-row lg:items-center lg:justify-between"
        >
          <TabsList>
            {DAYS.map((d) => (
              <TabTrigger key={d.id} value={String(d.id)}>
                {d.short}
              </TabTrigger>
            ))}
            <TabTrigger value="mine">{`My schedule (${saved.length})`}</TabTrigger>
          </TabsList>
          <div
            className={`relative -mx-vesper-4 md:mx-0 ${view === "mine" && saved.length === 0 ? "hidden" : ""}`}
          >
            <div
              // a fieldset would announce the chips as a form
              // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
              role="group"
              aria-label="Filter by track"
              className="no-scrollbar flex items-center gap-vesper-2 overflow-x-auto px-vesper-4 md:px-0"
            >
              {TRACKS.map((track) => (
                <Chip
                  key={track.id}
                  selected={tracks.includes(track.id)}
                  onChange={() => toggleTrack(track.id)}
                  className="shrink-0"
                  iconLeft={
                    <span
                      className="flex size-4 items-center justify-center"
                      data-track={track.id}
                    >
                      <span className="track-swatch" />
                    </span>
                  }
                >
                  {track.name}{" "}
                  <span className="tabular-nums opacity-70">
                    {countFor(track.id)}
                  </span>
                </Chip>
              ))}
            </div>
            {/* fade that says the chips keep going */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 w-vesper-8 bg-gradient-to-l from-vesper-background-primary md:hidden"
            />
          </div>
        </div>

        {DAYS.map((d) => (
          <TabPanel key={d.id} value={String(d.id)}>
            <Material
              variant="outlined"
              className="mt-vesper-6 overflow-hidden"
            >
              <TraceReadout
                sessionId={hovered}
                facts={`${d.long} · ${formatTime(dayAxis(d.id).from)} to ${formatTime(dayAxis(d.id).to)} · ${SESSIONS.filter((s) => s.day === d.id && isTalk(s)).length} sessions`}
                className="border-b border-vesper-border-tertiary px-vesper-4 py-vesper-2 md:px-vesper-6"
              />
              <div className="px-vesper-4 pt-vesper-4 pb-vesper-5 md:px-vesper-6">
                <Trace
                  label={`${d.long} drawn as a trace`}
                  animate
                  axis={dayAxis(d.id)}
                  groups={[
                    {
                      lanes: ROOMS.map((room) => ({
                        day: d.id,
                        room: room.id,
                      })),
                    },
                  ]}
                  tracks={tracks}
                  saved={saved}
                  activeId={hovered}
                  onHover={setHovered}
                  onSelect={(id) => setParams({ talk: id })}
                  playhead={live ? { day: today, minutes } : null}
                  you
                />
                <TrackLegend className="mt-vesper-4 max-md:hidden" />
              </div>
            </Material>

            <div className="mt-vesper-8 grid gap-vesper-12 lg:grid-cols-[1fr_20rem]">
              <SessionList
                sessions={SESSIONS.filter((s) => s.day === d.id && visible(s))}
                saved={saved}
                live={live && today === d.id ? minutes : null}
                filtered={tracks.length > 0}
                empty={<NoResults onClear={clearFilters} />}
              />
              <YourDay day={d.id} saved={saved} />
            </div>
          </TabPanel>
        ))}

        <TabPanel value="mine">
          <MySchedule
            saved={saved}
            visible={visible}
            onClear={clearFilters}
            filtered={tracks.length > 0}
            live={live ? { day: today, minutes } : null}
          />
        </TabPanel>
      </TabsRoot>
    </Container>
  );
}

function currentIn(room: RoomId, day: 1 | 2, minutes: number) {
  return SESSIONS.find(
    (s) =>
      s.day === day &&
      (s.room === room || s.room === null) &&
      s.start <= minutes &&
      minutes < s.end,
  );
}

function nextIn(room: RoomId, day: 1 | 2, minutes: number) {
  return SESSIONS.find(
    (s) => s.day === day && s.room === room && isTalk(s) && s.start > minutes,
  );
}

const inMinutes = (minutes: number) =>
  minutes < 60
    ? `in ${minutes} min`
    : `in ${Math.floor(minutes / 60)} h ${minutes % 60} min`;

/** During the event, a departure board with one row per room and your next saved talk. */
export function NowBoard({
  day,
  minutes,
  saved,
}: {
  day: 1 | 2;
  minutes: number;
  saved: readonly string[];
}) {
  const setParams = useSetParams();
  const mine = SESSIONS.find(
    (s) => s.day === day && saved.includes(s.id) && s.end > minutes,
  );
  return (
    <section aria-labelledby="now-heading" className="mb-vesper-8">
      <Material variant="outlined" className="overflow-hidden">
        <div className="flex items-baseline justify-between gap-vesper-4 border-b border-vesper-border-tertiary px-vesper-4 py-vesper-3 md:px-vesper-6">
          <Typography as="h2" id="now-heading" variant="label-md-bold">
            On now
          </Typography>
          <p className="m-0 tabular-nums">
            <Typography as="span" variant="heading-md">
              {formatTime(minutes)}
            </Typography>
            <Typography
              as="span"
              variant="label-sm"
              className="ml-vesper-2 text-vesper-text-tertiary"
            >
              {DAYS[day - 1].short}
            </Typography>
          </p>
        </div>
        <ul>
          {ROOMS.map((room) => {
            const now = currentIn(room.id, day, minutes);
            const next = nextIn(room.id, day, minutes);
            const progress = now
              ? (minutes - now.start) / (now.end - now.start)
              : 0;
            return (
              <li
                key={room.id}
                className="grid gap-x-vesper-8 gap-y-vesper-3 border-b border-vesper-border-tertiary px-vesper-4 py-vesper-4 last:border-0 md:grid-cols-[6rem_minmax(0,3fr)_minmax(0,2fr)] md:px-vesper-6"
              >
                <Typography
                  as="h3"
                  variant="label-md-bold"
                  className="md:pt-vesper-1"
                >
                  {room.name}
                </Typography>
                {now && isTalk(now) ? (
                  <button
                    type="button"
                    onClick={() => setParams({ talk: now.id })}
                    data-track={now.track}
                    className="hover-row -mx-vesper-2 flex flex-col gap-vesper-1 rounded-vesper-2 px-vesper-2 py-vesper-1 text-left focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
                  >
                    <Typography
                      as="span"
                      variant="heading-sm"
                      className="flex items-baseline gap-vesper-2 leading-vesper-snug"
                    >
                      <span
                        className="track-swatch -translate-y-0.5"
                        aria-hidden="true"
                      />
                      {now.title}
                    </Typography>
                    <Typography
                      as="span"
                      variant="copy-sm"
                      className="tabular-nums text-vesper-text-secondary"
                    >
                      {now.speakers
                        .map((id) => speakerById[id].name)
                        .join(", ")}{" "}
                      · until {formatTime(now.end)}
                    </Typography>
                    <span
                      className="mt-vesper-2 block h-[3px] w-full rounded-full bg-vesper-tint-neutral-200"
                      aria-hidden="true"
                    >
                      <span
                        className="block h-full rounded-full"
                        style={{
                          width: `${progress * 100}%`,
                          background: "var(--track)",
                        }}
                      />
                    </span>
                  </button>
                ) : (
                  <Typography
                    variant="copy-md"
                    className="text-vesper-text-secondary md:pt-vesper-1"
                  >
                    {now
                      ? `${now.title} until ${formatTime(now.end)}`
                      : next
                        ? "Changeover"
                        : "Done for the day"}
                  </Typography>
                )}
                {next ? (
                  <div className="flex items-start gap-vesper-1">
                    <button
                      type="button"
                      onClick={() => setParams({ talk: next.id })}
                      className="hover-row -mx-vesper-2 flex min-w-0 flex-1 flex-col gap-vesper-1 rounded-vesper-2 px-vesper-2 py-vesper-1 text-left focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
                    >
                      <Typography
                        as="span"
                        variant="label-sm"
                        className="tabular-nums text-vesper-text-secondary"
                      >
                        Next {formatTime(next.start)} ·{" "}
                        {inMinutes(next.start - minutes)}
                      </Typography>
                      <Typography
                        as="span"
                        variant="copy-sm-bold"
                        className="flex items-baseline gap-vesper-2"
                        data-track={next.track}
                      >
                        <span className="track-swatch" aria-hidden="true" />
                        {next.title}
                      </Typography>
                    </button>
                    <SaveButton session={next} />
                  </div>
                ) : (
                  <Typography
                    variant="copy-sm"
                    className="text-vesper-text-tertiary"
                  >
                    Nothing later today
                  </Typography>
                )}
              </li>
            );
          })}
          {!mine && (
            <li className="grid gap-x-vesper-8 gap-y-vesper-2 bg-vesper-background-secondary px-vesper-4 py-vesper-3 md:grid-cols-[6rem_1fr] md:px-vesper-6">
              <Typography as="h3" variant="label-md-bold">
                You
              </Typography>
              <Typography
                variant="copy-sm"
                className="text-vesper-text-secondary"
              >
                Save a talk with the bookmark and your next one shows here, with
                a countdown.
              </Typography>
            </li>
          )}
          {mine && (
            <li className="grid gap-x-vesper-8 gap-y-vesper-2 bg-vesper-background-secondary px-vesper-4 py-vesper-3 md:grid-cols-[6rem_1fr] md:px-vesper-6">
              <Typography as="h3" variant="label-md-bold">
                You
              </Typography>
              {/* the label is the saved talk's text inside Typography, deeper than the rule looks */}
              {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label */}
              <button
                type="button"
                onClick={() => setParams({ talk: mine.id })}
                className="text-left focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
              >
                <Typography
                  as="span"
                  variant="copy-sm"
                  className="tabular-nums"
                >
                  <strong>
                    {mine.start <= minutes ? "Now: " : "Next: "}
                    {mine.title}
                  </strong>
                  <span className="text-vesper-text-secondary">
                    {" "}
                    ·{" "}
                    {mine.start <= minutes
                      ? `until ${formatTime(mine.end)}`
                      : `${formatTime(mine.start)}, ${inMinutes(mine.start - minutes)}`}{" "}
                    in {roomById[mine.room!].name}
                  </span>
                </Typography>
              </button>
            </li>
          )}
        </ul>
      </Material>
    </section>
  );
}

function SessionRow({
  session,
  saved,
  past,
  current,
  sameStart,
  showDay = false,
}: {
  session: Session;
  saved: readonly string[];
  past: boolean;
  current: boolean;
  sameStart: boolean;
  showDay?: boolean;
}) {
  const setParams = useSetParams();
  const clash = saved.includes(session.id)
    ? clashesWith(session, saved)[0]
    : undefined;
  return (
    // a pointer can open the talk from anywhere on the row, and keyboards and
    // screen readers use the link on its title
    // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <li
      data-track={session.track}
      className={`hover-row relative grid cursor-pointer grid-cols-[4rem_1fr_auto] gap-x-vesper-4 border-b border-vesper-border-tertiary py-vesper-4 md:grid-cols-[5rem_6rem_1fr_auto] ${past ? "opacity-60" : ""}`}
      onClick={() => setParams({ talk: session.id })}
    >
      {current && (
        <span
          aria-hidden="true"
          className="absolute inset-y-0 -left-vesper-3 w-[2px] bg-vesper-border-strong md:-left-vesper-4"
        />
      )}
      {clash && !current && !past && (
        <span
          aria-hidden="true"
          className="absolute inset-y-vesper-2 -left-vesper-3 w-[3px] rounded-full md:-left-vesper-4"
          style={{ background: "var(--vesper-color-border-warning-base)" }}
        />
      )}
      <span className="flex flex-col gap-vesper-1">
        {showDay && (
          <Typography
            as="span"
            variant="label-xs"
            className="text-vesper-text-tertiary"
          >
            {DAYS[session.day - 1].short}
          </Typography>
        )}
        <Typography
          as="span"
          variant="label-md"
          className={`tabular-nums ${sameStart ? "text-vesper-text-tertiary" : ""}`}
        >
          {formatTime(session.start)}
        </Typography>
        <Typography
          as="span"
          variant="label-xs"
          className="tabular-nums text-vesper-text-tertiary"
        >
          {formatTime(session.end)}
        </Typography>
        <Typography
          as="span"
          variant="label-xs"
          className="mt-vesper-1 text-vesper-text-secondary md:hidden"
        >
          {roomById[session.room!].name}
        </Typography>
      </span>
      <Typography
        as="span"
        variant="label-md"
        className="text-vesper-text-secondary max-md:hidden"
      >
        {roomById[session.room!].name}
      </Typography>
      <div className="flex min-w-0 flex-col gap-vesper-2">
        <Typography
          as="h3"
          variant="copy-md-bold"
          className="leading-vesper-snug"
        >
          <a
            href={withBase(`/schedule?talk=${session.id}`)}
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              setParams({ talk: session.id });
            }}
            className="rounded-vesper-half focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
          >
            {session.title}
          </a>
        </Typography>
        <Typography variant="copy-sm" className="text-vesper-text-secondary">
          {session.speakers.map((id) => speakerById[id].name).join(", ")}
        </Typography>
        <Typography
          variant="copy-xs"
          className="flex flex-wrap items-center gap-x-vesper-2 text-vesper-text-tertiary"
        >
          {[
            <TrackName key="track" track={session.track} />,
            FORMAT_LABEL[session.format],
            session.seats ? `${session.seats} seats` : null,
          ]
            .filter(Boolean)
            .map((item, i) => (
              <span
                key={i}
                className="inline-flex items-center gap-x-vesper-2 tabular-nums"
              >
                {i > 0 && <span aria-hidden="true">·</span>}
                {item}
              </span>
            ))}
        </Typography>
        {clash && (
          <Typography
            variant="copy-xs"
            className={
              past ? "text-vesper-text-tertiary" : "text-vesper-text-warning"
            }
          >
            Overlaps “{clash.title}” at {formatTime(clash.start)} in{" "}
            {roomById[clash.room!].name}
          </Typography>
        )}
      </div>
      <div className="-mt-vesper-1">
        <SaveButton session={session} size="md" />
      </div>
    </li>
  );
}

function SessionList({
  sessions,
  saved,
  live,
  empty,
  filtered,
}: {
  sessions: Session[];
  saved: readonly string[];
  live: number | null;
  empty: ReactNode;
  filtered: boolean;
}) {
  const talks = sessions.filter(isTalk);
  if (talks.length === 0) return <div>{empty}</div>;

  return (
    <div className="flex flex-col">
      {filtered && (
        <Typography
          as="h2"
          variant="label-sm"
          className="mb-vesper-3 text-vesper-text-tertiary"
        >
          {talks.length} matching sessions
        </Typography>
      )}
      <ol className="flex flex-col border-t border-vesper-border-tertiary">
        {sessions.map((session, i) => {
          const past = live !== null && session.end <= live;
          if (!isTalk(session)) {
            return (
              <li
                key={session.id}
                className={`grid grid-cols-[4rem_1fr] items-center gap-vesper-4 border-b border-vesper-border-tertiary py-vesper-3 md:grid-cols-[5rem_6rem_1fr] ${past ? "opacity-60" : ""}`}
              >
                <Typography
                  as="span"
                  variant="label-md"
                  className="tabular-nums text-vesper-text-tertiary"
                >
                  {formatTime(session.start)}
                </Typography>
                <span
                  className="hatch h-vesper-3 rounded-vesper-half max-md:hidden"
                  aria-hidden="true"
                />
                <Typography
                  as="span"
                  variant="label-sm"
                  className="text-vesper-text-tertiary"
                >
                  {session.title} · {session.end - session.start} min
                </Typography>
              </li>
            );
          }
          return (
            <SessionRow
              key={session.id}
              session={session}
              saved={saved}
              past={past}
              current={
                live !== null && session.start <= live && live < session.end
              }
              sameStart={i > 0 && sessions[i - 1].start === session.start}
            />
          );
        })}
      </ol>
    </div>
  );
}

/** where saved talks overlap, as time ranges */
function overlapsOf(list: Session[]) {
  const ranges: { start: number; end: number }[] = [];
  list.forEach((a, i) =>
    list.slice(i + 1).forEach((b) => {
      const start = Math.max(a.start, b.start);
      const end = Math.min(a.end, b.end);
      if (a.day === b.day && start < end) ranges.push({ start, end });
    }),
  );
  return ranges;
}

/**
 * The side column lists the saved talks for this day in order, and calls out
 * overlaps. The "You" lane in the trace draws the same thing.
 */
function YourDay({ day, saved }: { day: 1 | 2; saved: readonly string[] }) {
  const setParams = useSetParams();
  const mine = SESSIONS.filter((s) => s.day === day && saved.includes(s.id));
  const dayName = DAYS[day - 1].long.split(",")[0];

  if (mine.length === 0) {
    const keynotes = SESSIONS.filter(
      (s) => s.day === day && s.format === "keynote",
    );
    return (
      <aside className="max-lg:hidden">
        <div className="sticky top-vesper-40 flex flex-col gap-vesper-4">
          <Typography as="h2" variant="label-md-bold">
            Your {dayName}
          </Typography>
          <Typography variant="copy-sm" className="text-vesper-text-secondary">
            Nothing saved yet. Most people start with the{" "}
            {keynotes.length > 1 ? "keynotes" : "keynote"}:
          </Typography>
          <ul className="flex flex-col gap-vesper-2">
            {keynotes.map((keynote) => (
              <li key={keynote.id} data-track={keynote.track}>
                <Material
                  variant="outlined"
                  className="flex items-center justify-between gap-vesper-3 py-vesper-2 pr-vesper-2 pl-vesper-3"
                >
                  <span className="flex min-w-0 flex-col gap-vesper-half">
                    <Typography
                      as="span"
                      variant="label-xs"
                      className="tabular-nums text-vesper-text-tertiary"
                    >
                      {formatTime(keynote.start)} ·{" "}
                      {roomById[keynote.room!].name}
                    </Typography>
                    <Typography
                      as="span"
                      variant="copy-sm-bold"
                      className="flex items-baseline gap-vesper-2 leading-vesper-snug"
                    >
                      <TrackSwatch track={keynote.track} />
                      {keynote.title}
                    </Typography>
                  </span>
                  <SaveButton session={keynote} />
                </Material>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    );
  }

  const clashes = overlapsOf(mine);
  return (
    <aside className="max-lg:hidden">
      <div className="sticky top-vesper-40 flex flex-col gap-vesper-3">
        <div className="flex items-baseline justify-between">
          <Typography as="h2" variant="label-md-bold">
            Your {dayName}
          </Typography>
          <Typography
            as="span"
            variant="label-sm"
            className="tabular-nums text-vesper-text-tertiary"
          >
            {mine.length} saved
            {clashes.length > 0 && (
              <span className="text-vesper-text-warning">
                {" "}
                · {clashes.length} overlap{clashes.length > 1 ? "s" : ""}
              </span>
            )}
          </Typography>
        </div>
        <ol className="flex flex-col border-t border-vesper-border-tertiary">
          {mine.map((session) => {
            const clash = clashesWith(session, saved)[0];
            return (
              <li
                key={session.id}
                data-track={session.track}
                className="relative border-b border-vesper-border-tertiary"
              >
                {clash && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-vesper-2 -left-vesper-3 w-[3px] rounded-full"
                    style={{
                      background: "var(--vesper-color-border-warning-base)",
                    }}
                  />
                )}
                <button
                  type="button"
                  onClick={() => setParams({ talk: session.id })}
                  className="hover-row -mx-vesper-2 grid w-[calc(100%+1rem)] grid-cols-[3rem_1fr] gap-vesper-3 rounded-vesper-2 px-vesper-2 py-vesper-3 text-left focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
                >
                  <Typography
                    as="span"
                    variant="label-sm"
                    className="tabular-nums text-vesper-text-secondary"
                  >
                    {formatTime(session.start)}
                  </Typography>
                  <span className="flex min-w-0 flex-col gap-vesper-1">
                    <Typography
                      as="span"
                      variant="copy-sm-bold"
                      className="flex items-baseline gap-vesper-2"
                    >
                      <TrackSwatch track={session.track} />
                      {session.title}
                    </Typography>
                    <Typography
                      as="span"
                      variant="copy-xs"
                      className="text-vesper-text-tertiary"
                    >
                      {roomById[session.room!].name}
                      {clash && (
                        <span className="text-vesper-text-warning">
                          {" "}
                          · overlaps{" "}
                          {Math.min(session.end, clash.end) -
                            Math.max(session.start, clash.start)}{" "}
                          min with {roomById[clash.room!].name}
                        </span>
                      )}
                    </Typography>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </aside>
  );
}

/** Both days of saved talks in one list, for checking at the event. */
function MySchedule({
  saved,
  visible,
  onClear,
  filtered,
  live,
}: {
  saved: readonly string[];
  visible: (s: Session) => boolean;
  onClear: () => void;
  filtered: boolean;
  live: { day: 1 | 2; minutes: number } | null;
}) {
  const setParams = useSetParams();
  const mine = SESSIONS.filter((s) => saved.includes(s.id));
  if (mine.length === 0) {
    const picks = [
      "d1-keynote",
      "d1-ws-first-kernel",
      "d2-keynote",
      "d2-closing-keynote",
    ].map((id) => sessionById[id]);
    return (
      <div className="mt-vesper-10 grid gap-vesper-10 lg:grid-cols-[1fr_1fr]">
        <div className="flex flex-col items-start gap-vesper-4">
          <Typography as="h2" variant="heading-md">
            Build your own schedule
          </Typography>
          <Typography
            variant="copy-md"
            className="max-w-[48ch] text-vesper-text-secondary"
          >
            Save sessions with the bookmark and they collect here for both days,
            with overlaps flagged. Saved talks stay on this device.
          </Typography>
          <Button variant="tertiary" onClick={() => setParams({ day: "1" })}>
            Browse Thursday
          </Button>
        </div>
        <div className="flex flex-col gap-vesper-3">
          <Typography as="h3" variant="label-md-bold">
            Good places to start
          </Typography>
          <ul className="flex flex-col border-t border-vesper-border-tertiary">
            {picks.map((session) => (
              <li
                key={session.id}
                data-track={session.track}
                className="flex items-center justify-between gap-vesper-4 border-b border-vesper-border-tertiary py-vesper-3"
              >
                <span className="flex min-w-0 flex-col gap-vesper-half">
                  <Typography
                    as="span"
                    variant="label-xs"
                    className="tabular-nums text-vesper-text-tertiary"
                  >
                    {DAYS[session.day - 1].short} · {formatTime(session.start)}{" "}
                    · {roomById[session.room!].name}
                  </Typography>
                  <Typography
                    as="span"
                    variant="copy-sm-bold"
                    className="flex items-baseline gap-vesper-2"
                  >
                    <TrackSwatch track={session.track} />
                    {session.title}
                  </Typography>
                </span>
                <SaveButton session={session} size="md" />
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }
  const shown = mine.filter(visible);
  if (shown.length === 0)
    return (
      <div className="mt-vesper-8">
        <NoResults onClear={onClear} />
      </div>
    );
  const clashes = overlapsOf(mine);
  return (
    <div className="mt-vesper-8 flex flex-col gap-vesper-10">
      <Material
        variant="outlined"
        className="overflow-hidden px-vesper-4 pt-vesper-4 pb-vesper-6 md:px-vesper-6"
      >
        <Trace
          label="Your saved talks across both days"
          groups={DAYS.map((d) => ({
            label: d.long,
            lanes: ROOMS.map((room) => ({ day: d.id, room: room.id })),
          }))}
          saved={saved}
          savedOnly
          you
          playhead={live}
          onSelect={(id) => setParams({ talk: id })}
        />
      </Material>
      <Typography
        variant="label-sm"
        className="-mb-vesper-6 tabular-nums text-vesper-text-tertiary"
      >
        {mine.length} saved across both days
        {clashes.length > 0 && (
          <span className="text-vesper-text-warning">
            {" "}
            · {clashes.length} overlap{clashes.length > 1 ? "s" : ""}
          </span>
        )}
      </Typography>
      {DAYS.map((d) => {
        const list = shown.filter((s) => s.day === d.id);
        if (list.length === 0) return null;
        return (
          <section key={d.id} className="flex flex-col">
            <Typography as="h2" variant="heading-sm" className="mb-vesper-3">
              {d.long}
            </Typography>
            <ol className="flex flex-col border-t border-vesper-border-tertiary">
              {list.map((session, i) => (
                <SessionRow
                  key={session.id}
                  session={session}
                  saved={saved}
                  past={
                    live !== null &&
                    live.day === d.id &&
                    session.end <= live.minutes
                  }
                  current={
                    live !== null &&
                    live.day === d.id &&
                    session.start <= live.minutes &&
                    live.minutes < session.end
                  }
                  sameStart={i > 0 && list[i - 1].start === session.start}
                />
              ))}
            </ol>
          </section>
        );
      })}
      {filtered && (
        <TextButton className="self-start" onClick={onClear}>
          Clear filters
        </TextButton>
      )}
    </div>
  );
}

function NoResults({ onClear }: { onClear: () => void }) {
  return (
    <div className="flex flex-col items-start gap-vesper-3 border-t border-vesper-border-tertiary py-vesper-10">
      <Typography as="h2" variant="heading-sm">
        No sessions match these filters
      </Typography>
      <TextButton onClick={onClear}>Clear filters</TextButton>
    </div>
  );
}
