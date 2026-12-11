import { Typography } from "@tenstorrent/vesper/typography";

import {
  type Condition,
  type Plant,
  type WaterState,
  dueLabel,
  speciesOf,
  LIGHT_LABEL,
} from "../lib/model";
import { hrefTo, onLinkClick } from "../lib/router";
import { PlantMark, waterWords } from "./PlantMark";

/**
 * A plant's row in a list shows its tile (identity and water left), name and
 * species on the left, and when it needs water on the right. Pot and light are
 * metadata, dropped first on phones.
 */
export function PlantRow({
  plant,
  state,
  condition,
  linked = true,
  withRoom = false,
  as: Element = "li",
}: {
  plant: Plant;
  state: WaterState;
  condition?: Condition | null;
  /** the name links to the plant's page */
  linked?: boolean;
  /** show the room in the metadata (the Plants list groups by room instead) */
  withRoom?: boolean;
  as?: "li" | "div";
}) {
  const species = speciesOf(plant);
  const path = `/plants/${plant.id}`;
  const late = state.late > 0;
  // one order everywhere: species, room, light, pot. The species goes when the
  // plant is named after it, and phones keep only the first fact.
  const facts = [
    ...(plant.name === species.name ? [] : [species.name]),
    ...(withRoom ? [plant.room] : []),
    LIGHT_LABEL[plant.light],
    `${plant.potCm}\u00a0cm pot`,
  ];
  const name = (
    <>
      {plant.name}
      <span className="sr-only">, {waterWords(state)}</span>
    </>
  );
  return (
    <Element className="row -mx-vesper-3 flex items-center gap-vesper-3 rounded-vesper-2 px-vesper-3 py-vesper-3">
      <PlantMark plant={plant} state={state} />
      <div className="flex min-w-0 flex-1 flex-col gap-vesper-1">
        {linked ? (
          <Typography
            as="a"
            href={hrefTo(path)}
            onClick={onLinkClick(path)}
            variant="copy-md"
            className="row-link text-vesper-text-primary"
          >
            {name}
          </Typography>
        ) : (
          <Typography
            as="span"
            variant="copy-md"
            className="text-vesper-text-primary"
          >
            {name}
          </Typography>
        )}
        <Typography
          as="span"
          variant="label-sm"
          className="min-w-0 truncate whitespace-nowrap text-vesper-text-tertiary"
        >
          {condition === "struggling" && (
            <span className="text-vesper-text-warning">Struggling · </span>
          )}
          {facts[0]}
          {facts.length > 1 && (
            <span className="hidden sm:inline">
              {" "}
              · {facts.slice(1).join(" · ")}
            </span>
          )}
        </Typography>
      </div>
      <Typography
        as="span"
        variant={late ? "label-sm-bold" : "label-sm"}
        className={`shrink-0 whitespace-nowrap tabular-nums ${
          late
            ? "text-vesper-text-warning"
            : state.until === 0
              ? "text-vesper-text-primary"
              : "text-vesper-text-secondary"
        }`}
      >
        {dueLabel(state)}
      </Typography>
    </Element>
  );
}
