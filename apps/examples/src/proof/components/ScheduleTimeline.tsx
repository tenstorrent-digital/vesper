import { Badge } from "@tenstorrent/vesper/badge";
import { Typography } from "@tenstorrent/vesper/typography";

import { OUT_OF_OVEN_STEP, type ScheduledStep } from "../lib/schedule";
import { formatClock, formatDay, formatDuration } from "../lib/time";
import { Moon } from "./icons";
import { StepMarker } from "./StepMarker";

/** Read-only plan timeline, grouped by day. Times share one auto-sized column via subgrid. */
export function ScheduleTimeline({ steps }: { steps: ScheduledStep[] }) {
  const days: { day: string; steps: ScheduledStep[] }[] = [];
  for (const s of steps) {
    const day = formatDay(s.start);
    if (days.at(-1)?.day !== day) days.push({ day, steps: [] });
    days.at(-1)!.steps.push(s);
  }
  const last = steps.at(-1)?.id;

  return (
    <div className="grid grid-cols-[max-content_var(--vesper-spacing-4)_minmax(0,1fr)] gap-x-vesper-3">
      {days.map(({ day, steps: daySteps }, d) => (
        <div key={day} className="col-span-3 grid grid-cols-subgrid">
          <Typography
            as="h4"
            variant="label-xs-mono"
            className={`eyebrow col-span-3 pb-vesper-3 ${d ? "pt-vesper-3" : ""}`}
          >
            {day}
          </Typography>
          <ol className="col-span-3 grid grid-cols-subgrid">
            {daySteps.map((s) => {
              const isOut = s.id === OUT_OF_OVEN_STEP;
              const passive = s.handsOnMin === 0;
              return (
                <li key={s.id} className="col-span-3 grid grid-cols-subgrid">
                  <Typography
                    as="time"
                    dateTime={new Date(s.start).toISOString()}
                    variant="copy-sm"
                    className={`tabular text-right whitespace-nowrap ${
                      s.atNight
                        ? "text-vesper-text-warning"
                        : "text-vesper-text-tertiary"
                    }`}
                  >
                    {formatClock(s.start)}
                  </Typography>
                  <div className="flex flex-col items-center pt-vesper-half">
                    <StepMarker
                      state="upcoming"
                      tone={s.atNight ? "warning" : undefined}
                    />
                    {s.id !== last && (
                      <span className="w-vesper-micro grow bg-vesper-border-tertiary" />
                    )}
                  </div>
                  <div className="flex min-w-0 flex-col gap-vesper-half pb-vesper-4">
                    <div className="flex flex-wrap items-center gap-x-vesper-2 gap-y-vesper-1">
                      <Typography
                        as="span"
                        variant={passive ? "copy-sm" : "copy-sm-bold"}
                        className={passive ? "text-vesper-text-secondary" : ""}
                      >
                        {s.title}
                      </Typography>
                      {s.atNight && (
                        <Badge
                          size="sm"
                          variant="warning"
                          subtle
                          icon={<Moon />}
                        >
                          Night
                        </Badge>
                      )}
                      {isOut && (
                        <Badge size="sm" variant="accent" subtle>
                          Out of the oven {formatClock(s.end)}
                        </Badge>
                      )}
                    </div>
                    <Typography
                      variant="copy-xs"
                      className="text-vesper-text-tertiary"
                    >
                      {passive
                        ? `Hands off · ${formatDuration(s.durationMin)}`
                        : s.handsOnMin < s.durationMin
                          ? `${s.handsOnMin}\u00a0min hands-on · next step in ${formatDuration(s.durationMin)}`
                          : formatDuration(s.durationMin)}
                    </Typography>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      ))}
    </div>
  );
}
