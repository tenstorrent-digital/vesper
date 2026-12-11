import { useState } from "react";

import { Admonition } from "@tenstorrent/vesper/admonition";
import { Button } from "@tenstorrent/vesper/button";
import { Download } from "@tenstorrent/vesper/icons";
import { Sheet } from "@tenstorrent/vesper/sheet";
import { Typography } from "@tenstorrent/vesper/typography";

import {
  DAYS,
  FORMAT_LABEL,
  ROOMS,
  SESSIONS,
  type Session,
  formatTime,
  isTalk,
  roomById,
  sessionById,
} from "../data/schedule";
import { type Speaker, speakerById } from "../data/speakers";
import { useLocation, useSetParams } from "../lib/router";
import { useSaved } from "../lib/saved";
import { SaveButton, clashesWith, downloadIcs, toggleSession } from "./save";
import { Trace } from "./Trace";
import { Bookmark, SpeakerDie, TrackName, TrackSwatch } from "./ui";

const dayOf = (session: Session) => DAYS[session.day - 1];

/** word joiners on both sides of the dash keep a time range on one line */
export const whenOf = (session: Session) =>
  `${dayOf(session).long} · ${formatTime(session.start)}\u2060–\u2060${formatTime(session.end)}${session.room ? ` · ${roomById[session.room].name}` : ""}`;

/** Keep showing the last value while a sheet animates closed. */
function useLast<T>(value: T | undefined) {
  // kept in state, and updated during render when a new value arrives
  const [last, setLast] = useState(value);
  if (value !== undefined && value !== last) setLast(value);
  return value ?? last;
}

export function SessionSheet() {
  const { params } = useLocation();
  const setParams = useSetParams();
  const saved = useSaved();
  const current = sessionById[params.get("talk") ?? ""];
  const session = useLast(current);
  if (!session) return null;
  const isSaved = saved.includes(session.id);
  const clashes = clashesWith(session, saved);
  const sameTime = SESSIONS.filter(
    (other) =>
      other.id !== session.id &&
      isTalk(other) &&
      other.day === session.day &&
      other.room !== session.room &&
      other.start < session.end &&
      session.start < other.end,
  );

  return (
    <Sheet
      open={Boolean(current)}
      onOpenChange={(open) => !open && setParams({ talk: null })}
      title={session.title}
      description={whenOf(session)}
    >
      <div className="flex flex-col gap-vesper-8">
        <div className="flex flex-col gap-vesper-4">
          <Typography
            variant="label-sm"
            className="flex flex-wrap items-center gap-x-vesper-2 gap-y-vesper-1 text-vesper-text-secondary"
          >
            <TrackName track={session.track} />
            <span aria-hidden="true">·</span>
            {FORMAT_LABEL[session.format]}
            {session.level && (
              <>
                <span aria-hidden="true">·</span>
                {session.level}
              </>
            )}
          </Typography>
          {session.abstract && (
            <Typography variant="copy-md" className="leading-vesper-normal">
              {session.abstract}
            </Typography>
          )}
          {session.seats && (
            <Typography
              variant="copy-sm"
              className="text-vesper-text-secondary"
            >
              {session.seats} seats, first come at the door. Bring a laptop.
            </Typography>
          )}
          {isSaved && clashes.length > 0 && (
            <Admonition variant="warning" subtle size="sm">
              Overlaps with “{clashes[0].title}”, which you also saved.
            </Admonition>
          )}
        </div>

        {session.room && (
          <div className="-mx-vesper-1">
            <Trace
              label="Where this session sits in the day"
              axis={{ from: session.start - 60, to: session.end + 60 }}
              groups={[
                {
                  lanes: ROOMS.map((room) => ({
                    day: session.day,
                    room: room.id,
                  })),
                },
              ]}
              activeId={session.id}
              saved={saved}
              minPxPerMinute={0}
              onSelect={(id) => setParams({ talk: id })}
            />
          </div>
        )}

        <div className="flex flex-wrap gap-vesper-2">
          <Button
            className="min-w-[9.5rem] max-sm:flex-1"
            iconLeft={<Bookmark filled={isSaved} width={16} height={16} />}
            onClick={() => toggleSession(session)}
            aria-pressed={isSaved}
          >
            {isSaved ? "Saved" : "Save talk"}
          </Button>
          <Button
            variant="tertiary"
            className="max-sm:flex-1"
            iconLeft={<Download width={16} height={16} />}
            onClick={() => downloadIcs(session, dayOf(session).date)}
          >
            Add to calendar
          </Button>
        </div>

        {sameTime.length > 0 && (
          <section className="flex flex-col gap-vesper-3">
            <Typography as="h3" variant="label-md-bold">
              At the same time
            </Typography>
            <ul className="flex flex-col">
              {sameTime.map((other) => (
                <li
                  key={other.id}
                  className="border-b border-vesper-border-tertiary last:border-0"
                  data-track={other.track}
                >
                  <div className="flex items-center gap-vesper-2 py-vesper-2">
                    <button
                      type="button"
                      onClick={() => setParams({ talk: other.id })}
                      className="hover-row -mx-vesper-2 flex min-w-0 flex-1 flex-col gap-vesper-half rounded-vesper-2 px-vesper-2 py-vesper-1 text-left focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
                    >
                      <Typography
                        as="span"
                        variant="label-xs"
                        className="tabular-nums text-vesper-text-tertiary"
                      >
                        {formatTime(other.start)}–{formatTime(other.end)} ·{" "}
                        {roomById[other.room!].name}
                      </Typography>
                      <Typography
                        as="span"
                        variant="copy-sm-bold"
                        className="flex items-center gap-vesper-2"
                      >
                        <TrackSwatch track={other.track} />
                        {other.title}
                      </Typography>
                    </button>
                    <SaveButton session={other} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {session.speakers.length > 0 && (
          <section className="flex flex-col gap-vesper-3">
            <Typography as="h3" variant="label-md-bold">
              {session.speakers.length > 1 ? "Speakers" : "Speaker"}
            </Typography>
            <ul className="flex flex-col">
              {session.speakers.map((id) => (
                <SpeakerRow
                  key={id}
                  speaker={speakerById[id]}
                  onOpen={() => setParams({ talk: null, speaker: id })}
                />
              ))}
            </ul>
          </section>
        )}
      </div>
    </Sheet>
  );
}

function SpeakerRow({
  speaker,
  onOpen,
}: {
  speaker: Speaker;
  onOpen: () => void;
}) {
  return (
    <li className="border-b border-vesper-border-tertiary last:border-0">
      <button
        type="button"
        onClick={onOpen}
        className="hover-row -mx-vesper-2 flex w-[calc(100%+1rem)] items-center gap-vesper-3 rounded-vesper-2 px-vesper-2 py-vesper-3 text-left focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
      >
        <SpeakerDie speaker={speaker} />
        <span className="flex min-w-0 flex-col gap-vesper-1">
          <Typography as="span" variant="label-md-bold">
            {speaker.name}
          </Typography>
          <Typography
            as="span"
            variant="copy-sm"
            className="text-vesper-text-secondary"
          >
            {speaker.role}, {speaker.org}
          </Typography>
        </span>
      </button>
    </li>
  );
}

export function SpeakerSheet() {
  const { params } = useLocation();
  const setParams = useSetParams();
  const current = speakerById[params.get("speaker") ?? ""];
  const speaker = useLast(current);
  if (!speaker) return null;
  const sessions = SESSIONS.filter((session) =>
    session.speakers.includes(speaker.id),
  );

  return (
    <Sheet
      open={Boolean(current)}
      onOpenChange={(open) => !open && setParams({ speaker: null })}
      title={speaker.name}
      description={`${speaker.role}, ${speaker.org} · ${speaker.city}`}
    >
      <div className="flex flex-col gap-vesper-8">
        <div className="flex items-start gap-vesper-4">
          <SpeakerDie speaker={speaker} size="lg" />
          <Typography variant="copy-md" className="leading-vesper-normal">
            {speaker.bio}
          </Typography>
        </div>
        <section className="flex flex-col gap-vesper-3">
          <Typography as="h3" variant="label-md-bold">
            {sessions.length > 1 ? "Sessions" : "Session"}
          </Typography>
          <Trace
            label={`When ${speaker.name} is on stage`}
            groups={DAYS.map((d) => ({
              label: d.short,
              lanes: ROOMS.map((room) => ({ day: d.id, room: room.id })),
            }))}
            highlight={sessions.map((session) => session.id)}
            minPxPerMinute={0}
            onSelect={(id) => setParams({ speaker: null, talk: id })}
          />
          <ul className="flex flex-col">
            {sessions.map((session) => (
              <li
                key={session.id}
                data-track={session.track}
                className="flex items-center gap-vesper-2 border-b border-vesper-border-tertiary last:border-0"
              >
                <button
                  type="button"
                  onClick={() => setParams({ speaker: null, talk: session.id })}
                  className="hover-row -mx-vesper-2 flex min-w-0 flex-1 flex-col gap-vesper-1 rounded-vesper-2 px-vesper-2 py-vesper-3 text-left focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
                >
                  <Typography
                    as="span"
                    variant="label-xs"
                    className="tabular-nums text-vesper-text-tertiary"
                  >
                    {DAYS[session.day - 1].short} · {formatTime(session.start)}{" "}
                    · {session.room ? roomById[session.room].name : ""} ·{" "}
                    {FORMAT_LABEL[session.format]}
                  </Typography>
                  <Typography
                    as="span"
                    variant="copy-sm-bold"
                    className="flex items-baseline gap-vesper-2"
                  >
                    <TrackSwatch track={session.track} />
                    {session.title}
                  </Typography>
                </button>
                <SaveButton session={session} />
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Sheet>
  );
}
