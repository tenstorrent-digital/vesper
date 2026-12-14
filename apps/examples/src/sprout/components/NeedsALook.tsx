import { Typography } from "@tenstorrent/vesper/typography";

import { HEALTH, latestHealth, repotStatus, repotWhen } from "../lib/care";
import { format, now } from "../lib/clock";
import { plantStates, poseOf, waterLeft } from "../lib/plan";
import { Link } from "../lib/router";
import { useData } from "../lib/store";
import { HealthMark } from "./HealthMark";
import { PlantGlyph } from "./PlantGlyph";

/**
 * Plant care beyond water: the plants you've noted as struggling, and pots
 * that are overdue for repotting.
 */
export function NeedsALook() {
  const data = useData();
  const at = now();
  const items = plantStates(data, at)
    .map((state) => {
      const health = latestHealth(data.notes, state.plant.id);
      const repot = repotStatus(state.plant, data.events, at);
      const struggling = health?.health === "struggling";
      return { state, health, repot, struggling };
    })
    .filter((item) => item.struggling || item.repot.due)
    .toSorted((a, b) => Number(b.struggling) - Number(a.struggling));

  return (
    <section aria-labelledby="look-title" className="flex flex-col">
      <Typography
        as="h2"
        id="look-title"
        variant="heading-sm"
        className="pb-vesper-3"
      >
        Needs a look
      </Typography>
      {items.length === 0 ? (
        <Typography
          variant="copy-sm"
          className="border-t border-vesper-border-tertiary py-vesper-4 text-vesper-text-secondary"
        >
          No plant is struggling, and every pot still fits.
        </Typography>
      ) : (
        <ul className="m-0 list-none border-t border-vesper-border-tertiary p-0">
          {items.map(({ state, health, repot, struggling }) => (
            <li
              key={state.plant.id}
              className="sprout-row sprout-hover relative flex items-start gap-vesper-3 border-b border-vesper-border-tertiary py-vesper-3 transition-colors duration-vesper-fast"
            >
              <PlantGlyph
                form={state.species.form}
                pose={poseOf(state)}
                water={waterLeft(state)}
                size={32}
                className="text-vesper-icon-secondary"
              />
              <div className="flex min-w-0 flex-1 flex-col gap-vesper-2">
                <Link
                  to={`/plants/${state.plant.id}`}
                  className="truncate text-inherit no-underline focus-visible:outline-none after:absolute after:inset-0 after:content-['']"
                >
                  <Typography as="span" variant="label-md-bold">
                    {state.plant.name}
                  </Typography>
                </Link>
                {struggling && health?.health && (
                  <Typography
                    as="span"
                    variant="label-sm"
                    className="flex items-center gap-vesper-2 whitespace-nowrap text-vesper-text-secondary [&_*]:whitespace-nowrap"
                  >
                    <HealthMark health={health.health} />
                    {HEALTH.find((item) => item.value === health.health)?.label}
                    <span className="text-vesper-text-tertiary">
                      {`· ${format.ago(new Date(health.at), at)}`}
                    </span>
                  </Typography>
                )}
                {repot.due && (
                  <Typography
                    as="p"
                    variant="copy-sm"
                    className="text-vesper-text-secondary"
                  >
                    {`${repotWhen(at, data.hemisphere)} · `}
                    <span className="text-vesper-text-warning">
                      {`${format.months(repot.months)} in its pot`}
                    </span>
                  </Typography>
                )}
                {struggling && health && (
                  <Typography
                    variant="copy-sm"
                    className="line-clamp-2 text-vesper-text-tertiary"
                  >
                    {health.text}
                  </Typography>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
