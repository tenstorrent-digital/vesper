import { Typography } from "@tenstorrent/vesper/typography";

import { TRACKS } from "../data/schedule";
import { TrackSwatch } from "./ui";

export function TrackLegend({ className = "" }: { className?: string }) {
  return (
    <ul
      className={`flex flex-wrap items-center gap-x-vesper-6 gap-y-vesper-2 ${className}`}
    >
      {TRACKS.map((track) => (
        <li key={track.id} className="flex items-center gap-vesper-2">
          <TrackSwatch track={track.id} />
          <Typography
            as="span"
            variant="label-sm"
            className="text-vesper-text-secondary"
          >
            {track.name}
          </Typography>
        </li>
      ))}
      <li className="flex items-center gap-vesper-2">
        <span
          aria-hidden="true"
          className="hatch inline-block size-vesper-3 rounded-vesper-half border border-vesper-border-secondary bg-vesper-tint-neutral-100"
        />
        <Typography
          as="span"
          variant="label-sm"
          className="text-vesper-text-secondary"
        >
          Breaks
        </Typography>
      </li>
    </ul>
  );
}
