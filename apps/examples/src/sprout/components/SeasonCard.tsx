import { Typography } from "@tenstorrent/vesper/typography";

import { seasonFactor, seasonOf } from "../lib/care";
import { now } from "../lib/clock";
import { useData } from "../lib/store";

const MONTHS = ["J", "F", "M", "A", "M", "J", "J", "A", "S", "O", "N", "D"];
/** chart height in px, and where the spring baseline sits from the top */
const HEIGHT = 80;
const MOST = 0.25;
const LEAST = 0.2;
const SCALE = HEIGHT / (MOST + LEAST);
const BASELINE = MOST * SCALE;

/**
 * How much plants drink each month compared with spring, to scale: bars rise
 * above a spring baseline in the long days of summer and fall below it in
 * winter. This month is darker, with its value beside it. Sky stays reserved
 * for logged water, so the bars are neutral.
 */
export function SeasonCard() {
  const data = useData();
  const at = now();
  const season = seasonOf(at, data.hemisphere);
  const factor = seasonFactor(at, data.hemisphere);
  const current = at.getMonth();
  const year = at.getFullYear();
  const months = MONTHS.map((letter, month) => ({
    letter,
    month,
    // how much they drink, relative to spring: the inverse of the gap between waterings
    drink: 1 / seasonFactor(new Date(year, month, 15), data.hemisphere) - 1,
  }));
  // today's figures, so the bar's label and the caption agree
  const drinkNow = 1 / factor - 1;
  const drinkPercent = Math.round(Math.abs(drinkNow) * 100);
  const apart = Math.round(Math.abs(factor - 1) * 100);
  const caption =
    apart < 4
      ? "Plants drink at their spring pace."
      : factor > 1
        ? `Plants drink ${drinkPercent}% less, so waterings are ${apart}% further apart until spring.`
        : `Plants drink ${drinkPercent}% more, so waterings are ${apart}% closer together.`;
  const value = `${drinkNow >= 0 ? "+" : "\u2212"}${drinkPercent}%`;

  return (
    <section
      aria-labelledby="season-title"
      className="flex flex-col gap-vesper-4"
    >
      <Typography as="h2" id="season-title" variant="heading-sm">
        {season}
      </Typography>
      <figure className="m-0 flex flex-col gap-vesper-3">
        <div
          aria-hidden="true"
          className="grid grid-cols-[3rem_minmax(0,1fr)] gap-x-vesper-2"
        >
          <div className="relative" style={{ height: HEIGHT }}>
            <Typography
              as="span"
              variant="label-xs"
              className="absolute right-0 -translate-y-1/2 text-vesper-text-tertiary"
              style={{ top: BASELINE }}
            >
              Spring
            </Typography>
          </div>
          <div
            className="relative grid gap-vesper-1"
            style={{
              height: HEIGHT,
              gridTemplateColumns: "repeat(12, minmax(0, 1fr))",
            }}
          >
            <span
              className="absolute inset-x-0 h-px bg-vesper-border-tertiary"
              style={{ top: BASELINE }}
            />
            {months.map(({ month, drink }) => {
              const size = Math.max(2, Math.abs(drink) * SCALE);
              const isNow = month === current;
              return (
                <span key={month} className="relative">
                  <span
                    className="absolute inset-x-0"
                    style={{
                      ...(drink >= 0
                        ? { bottom: HEIGHT - BASELINE, height: size }
                        : { top: BASELINE, height: size }),
                      borderRadius: drink >= 0 ? "2px 2px 0 0" : "0 0 2px 2px",
                      background: isNow
                        ? "var(--vesper-color-icon-secondary)"
                        : "var(--vesper-color-tint-neutral-300)",
                    }}
                  />
                  {isNow && (
                    <Typography
                      as="span"
                      variant="label-xs"
                      className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-vesper-text-primary tabular-nums"
                      style={
                        drink >= 0
                          ? { bottom: HEIGHT - BASELINE + size + 4 }
                          : { bottom: HEIGHT - BASELINE + 4 }
                      }
                    >
                      {value}
                    </Typography>
                  )}
                </span>
              );
            })}
          </div>
          <span />
          <div
            className="grid gap-vesper-1"
            style={{ gridTemplateColumns: "repeat(12, minmax(0, 1fr))" }}
          >
            {months.map(({ letter, month }) => (
              <Typography
                key={month}
                as="span"
                variant="label-xs"
                className={`pt-vesper-2 text-center ${month === current ? "text-vesper-text-primary" : "text-vesper-text-tertiary"}`}
              >
                {letter}
              </Typography>
            ))}
          </div>
        </div>
        <Typography
          as="figcaption"
          variant="copy-sm"
          className="text-vesper-text-secondary"
        >
          {caption}
        </Typography>
      </figure>
    </section>
  );
}
