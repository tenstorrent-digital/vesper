import { Button } from "@tenstorrent/vesper/button";
import { Add } from "@tenstorrent/vesper/icons";
import { Material } from "@tenstorrent/vesper/material";
import { Typography } from "@tenstorrent/vesper/typography";

import { PlantMark } from "../components/PlantMark";
import { SPECIES, intervalFor } from "../lib/model";
import { STARTER_SPECIES } from "../lib/seed";
import { openOverlay } from "../lib/ui";

/**
 * The outline of a row on Today, where the real rows will appear. It doesn't
 * show names, only placeholder bars, with the tile's water at empty, half and
 * full. Dashes mean "not yet", as the projection does on a plant's history.
 */
function OutlineRow({ fill }: { fill: number }) {
  return (
    <div className="flex items-center gap-vesper-3 py-vesper-3">
      <span className="relative size-vesper-10 shrink-0 overflow-hidden rounded-vesper-2 border border-dashed border-vesper-border-secondary">
        <span
          className="absolute inset-x-0 bottom-0 bg-vesper-tint-neutral-200"
          style={{ height: `${fill * 100}%` }}
        />
      </span>
      <span className="flex flex-1 flex-col gap-vesper-2">
        <span className="h-vesper-2 w-24 rounded-vesper-half bg-vesper-tint-neutral-300" />
        <span className="h-vesper-2 w-16 rounded-vesper-half bg-vesper-tint-neutral-200" />
      </span>
      <span className="h-vesper-10 w-[6.5rem] shrink-0 rounded-vesper-2 border border-dashed border-vesper-border-secondary" />
    </div>
  );
}

/**
 * First run: no plants yet. It shows the outline of what will live here and
 * the one action that fills it. Below them are common species to start from,
 * and each opens the form with that species picked. No fake plants.
 */
export function FirstRunPanel() {
  return (
    <section aria-labelledby="first-run-title" className="max-w-[44rem]">
      <Typography as="h1" id="first-run-title" variant="heading-lg">
        Add your first plant
      </Typography>
      <div
        aria-hidden="true"
        className="mt-vesper-6 flex flex-col divide-y divide-vesper-border-tertiary"
      >
        <OutlineRow fill={0} />
        <OutlineRow fill={0.5} />
        <OutlineRow fill={1} />
      </div>
      <Button
        className="mt-vesper-6"
        iconLeft={<Add width={16} height={16} />}
        onClick={() => openOverlay({ kind: "add" })}
      >
        Add plant
      </Button>
      <Typography
        as="h2"
        variant="copy-sm"
        className="mt-vesper-10 text-vesper-text-tertiary"
      >
        Or start from a common one, in a 15&nbsp;cm pot
      </Typography>
      <ul className="mt-vesper-3 grid grid-cols-1 gap-vesper-3 sm:grid-cols-2">
        {STARTER_SPECIES.map((id) => {
          const species = SPECIES.find((s) => s.id === id)!;
          const summer = intervalFor({ speciesId: id, potCm: 15 }, "summer");
          const winter = intervalFor({ speciesId: id, potCm: 15 }, "winter");
          return (
            <li key={id}>
              <Material
                as="button"
                type="button"
                variant="interactive"
                className="pressable flex w-full items-center gap-vesper-3 p-vesper-3 text-left"
                onClick={() => openOverlay({ kind: "add", speciesId: id })}
              >
                <PlantMark plant={{ speciesId: id }} />
                <span className="flex min-w-0 flex-col gap-vesper-1">
                  <Typography
                    as="span"
                    variant="label-md"
                    className="text-vesper-text-primary"
                  >
                    {species.name}
                  </Typography>
                  <Typography
                    as="span"
                    variant="copy-xs"
                    className="text-vesper-text-tertiary"
                  >
                    Every {summer} days in summer, {winter} in winter
                  </Typography>
                </span>
              </Material>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
