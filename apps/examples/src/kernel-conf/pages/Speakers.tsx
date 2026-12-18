import { Chip } from "@tenstorrent/vesper/chip";
import { Typography } from "@tenstorrent/vesper/typography";

import { Container, PageHeader, SpeakerDie } from "../components/ui";
import { DAYS, SESSIONS, TRACKS, formatTime, roomById } from "../data/schedule";
import { SPEAKERS } from "../data/speakers";
import { useLocation, useSetParams } from "../lib/router";

const CITIES = new Set(SPEAKERS.map((speaker) => speaker.city)).size;

export function Speakers() {
  const { params } = useLocation();
  const setParams = useSetParams();
  const track = params.get("track");
  const list = SPEAKERS.filter(
    (speaker) => !track || speaker.track === track,
  ).toSorted((a, b) =>
    a.name.split(" ").at(-1)!.localeCompare(b.name.split(" ").at(-1)!),
  );

  return (
    <Container>
      <PageHeader
        title="Speakers"
        facts={`${SPEAKERS.length} speakers from ${CITIES} cities`}
      >
        <div className="relative -mx-vesper-4 md:mx-0">
          <div
            // a fieldset would announce the chips as a form
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
            role="group"
            aria-label="Filter by track"
            className="no-scrollbar flex gap-vesper-2 overflow-x-auto px-vesper-4 md:flex-wrap md:px-0"
          >
            {TRACKS.map((item) => (
              <Chip
                key={item.id}
                selected={track === item.id}
                onChange={(selected) =>
                  setParams({ track: selected ? item.id : null })
                }
                iconLeft={
                  <span
                    className="flex size-4 items-center justify-center"
                    data-track={item.id}
                  >
                    <span className="track-swatch" />
                  </span>
                }
                className="shrink-0"
              >
                {item.name}{" "}
                <span className="tabular-nums opacity-70">
                  {
                    SPEAKERS.filter((speaker) => speaker.track === item.id)
                      .length
                  }
                </span>
              </Chip>
            ))}
          </div>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 right-0 w-vesper-8 bg-gradient-to-l from-vesper-background-primary md:hidden"
          />
        </div>
      </PageHeader>

      <ul className="grid gap-x-vesper-8 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((speaker) => {
          const sessions = SESSIONS.filter((session) =>
            session.speakers.includes(speaker.id),
          );
          // show the session from their own track, which the monogram's tint matches
          const first =
            sessions.find((session) => session.track === speaker.track) ??
            sessions[0];
          return (
            <li
              key={speaker.id}
              className="border-t border-vesper-border-tertiary"
            >
              <button
                type="button"
                onClick={() => setParams({ speaker: speaker.id })}
                className="hover-row pressable -mx-vesper-3 flex h-full w-[calc(100%+1.5rem)] items-start gap-vesper-4 rounded-vesper-2 px-vesper-3 py-vesper-5 text-left focus-visible:shadow-vesper-focus-ring focus-visible:outline-none"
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
                    {speaker.role}, {speaker.org} · {speaker.city}
                  </Typography>
                  <Typography
                    as="span"
                    variant="copy-sm"
                    className="mt-vesper-2"
                  >
                    {first.title}
                  </Typography>
                  <Typography
                    as="span"
                    variant="copy-xs"
                    className="tabular-nums text-vesper-text-tertiary"
                  >
                    {DAYS[first.day - 1].short} · {formatTime(first.start)} ·{" "}
                    {roomById[first.room!].name}
                    {sessions.length > 1 &&
                      ` · +${sessions.length - 1} ${sessions.length > 2 ? "sessions" : "session"}`}
                  </Typography>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </Container>
  );
}
