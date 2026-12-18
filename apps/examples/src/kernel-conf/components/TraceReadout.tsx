import { Typography } from "@tenstorrent/vesper/typography";

import { DAYS, formatTime, roomById, sessionById } from "../data/schedule";
import { speakerById } from "../data/speakers";
import { TrackSwatch } from "./ui";

/** The trace's header line shows what's under the pointer, like a trace viewer's readout. */
export function TraceReadout({
  sessionId,
  className = "",
  prefix,
  facts,
}: {
  sessionId: string | null;
  className?: string;
  prefix?: string;
  /** shown when nothing is under the pointer */
  facts?: string;
}) {
  const session = sessionId ? sessionById[sessionId] : undefined;
  if (!session)
    return (
      <div className={`flex min-h-vesper-12 items-center ${className}`}>
        <Typography
          as="span"
          variant="label-sm"
          className="tabular-nums text-vesper-text-tertiary"
        >
          {facts}
        </Typography>
      </div>
    );
  const speakers = session.speakers
    .map((id) => speakerById[id].name)
    .join(", ");
  return (
    <div
      className={`flex min-h-vesper-12 flex-col justify-center gap-vesper-1 md:flex-row md:items-center md:justify-start md:gap-vesper-4 ${className}`}
      aria-live="polite"
    >
      <Typography
        as="span"
        variant="label-sm"
        className="whitespace-nowrap tabular-nums text-vesper-text-tertiary"
      >
        {prefix ?? DAYS[session.day - 1].short} · {formatTime(session.start)}–
        {formatTime(session.end)}
        {session.room ? ` · ${roomById[session.room].name}` : ""}
      </Typography>
      <span className="flex min-w-0 items-center gap-vesper-2">
        <TrackSwatch track={session.track} />
        <Typography
          as="span"
          variant="label-md-bold"
          className="truncate"
          title={session.title}
        >
          {session.title}
        </Typography>
      </span>
      {speakers && (
        <Typography
          as="span"
          variant="label-sm"
          className="truncate text-vesper-text-secondary max-md:hidden"
        >
          {speakers}
        </Typography>
      )}
    </div>
  );
}
